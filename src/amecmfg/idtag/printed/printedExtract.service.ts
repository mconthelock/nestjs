import { Injectable } from '@nestjs/common';
import { PDFParse } from 'pdf-parse';

export interface ItemPackingInfo {
    item: string;
    itemPacking: string;
    line?: string;
}

export interface TextCoordItem {
    str: string;
    x: number;
    y: number;
    width: number;
}

export interface TextCoordLine {
    y: number;
    text: string;
    items: TextCoordItem[];
}

export interface ExtractedPageData {
    pageNumber: number; // 1-based sequential data page index in the output PDF
    sourcePdfPageIndex: number; // 0-based page index in the source PDF
    tagNo: string;
    item: string;
    packing: string;
    process: string;
    drawing: string;
    fileMfgNo: Array<{ orderNo: string; qty: number }>;
}

export interface ExtractedPdfResult {
    totalPages: number;
    skippedDuplicateCount: number;
    pages: ExtractedPageData[];
}

@Injectable()
export class PrintedExtractService {
    private readonly itemPackingRegex =
        /(?<![A-Z0-9])([A-Z0-9]{5,9})\s+(?:G|-)?\d{2}\s+(?:[A-Z])?\s*(\d{3})\s+((?:\d{5}|[A-Z0-9*]{2,6}|\d{3}[A-Z0-9]{2}))(?![A-Z0-9])/i;

    private readonly drawingRegex = /\b(?![A-Z]+\b)[A-Z0-9]{5,9}(?:\s?[G\-]\d+)?(?:\sL\d+)?\b/i;

    private extractInBoundingBox(
        items: TextCoordItem[],
        xMin: number,
        xMax: number,
        yMin: number,
        yMax: number,
    ): string {
        return items
            .filter((i) => i.x >= xMin && i.x <= xMax && i.y >= yMin && i.y <= yMax)
            .sort((a, b) => (Math.abs(b.y - a.y) > 3 ? b.y - a.y : a.x - b.x))
            .map((i) => i.str.trim())
            .filter(Boolean)
            .join(' ')
            .trim();
    }

    private toCoordItems(rawItems: any[]): TextCoordItem[] {
        const coordItems: TextCoordItem[] = [];
        for (const raw of rawItems ?? []) {
            if (!raw || typeof raw.str !== 'string') continue;
            const cleaned = raw.str.replace(/\u00a0/g, ' ');
            if (!cleaned.trim()) continue;
            const transform = Array.isArray(raw.transform) ? raw.transform : [1, 0, 0, 1, 0, 0];
            coordItems.push({
                str: cleaned,
                x: Number(transform[4] ?? 0),
                y: Number(transform[5] ?? 0),
                width: Number(raw.width ?? 0),
            });
        }
        return coordItems;
    }

    async extractPagesFromPdfBuffer(
        pdfBytes: Uint8Array | Buffer,
        concurrency = 10,
        existingTags?: Set<string>,
    ): Promise<ExtractedPdfResult> {
        // Clone buffer so pdfjs-dist worker transfer never detaches the caller's Buffer
        const data = Uint8Array.from(pdfBytes);

        const parser = new PDFParse({ data });
        try {
            const pdfDoc = await (parser as any).load();
            const totalPages: number = pdfDoc.numPages;
            // Page 1 (index 0) is start cover page; last page (index totalPages - 1) is end cover page
            const lastDataPdfPage = totalPages >= 3 ? totalPages - 1 : totalPages;
            const pdfPageNumbers: number[] = [];
            for (let pdfPageNo = 2; pdfPageNo <= lastDataPdfPage; pdfPageNo++) {
                pdfPageNumbers.push(pdfPageNo);
            }

            const rawResults: Array<ExtractedPageData | null> = new Array(pdfPageNumbers.length).fill(
                null,
            );
            const batchSize = Math.max(1, concurrency);
            let skippedDuplicateCount = 0;

            for (let start = 0; start < pdfPageNumbers.length; start += batchSize) {
                const slice = pdfPageNumbers.slice(start, start + batchSize);
                await Promise.all(
                    slice.map(async (pdfPageNo, offset) => {
                        const page = await pdfDoc.getPage(pdfPageNo);
                        try {
                            const textContentObj = await page.getTextContent();
                            const coordItems = this.toCoordItems(textContentObj.items);

                            // Calibrated AS400 ID Tag form (576 x 864) Bounding Box extraction
                            const bboxTagNo = this.extractInBoundingBox(
                                coordItems,
                                70,
                                175,
                                825,
                                835,
                            ).replace(/\s/g, '');

                            if (bboxTagNo) {
                                // Fast skip: if this PAGE_TAG already exists in the same schedule (e.g., subcon -> vpc), skip immediately
                                if (existingTags && existingTags.has(bboxTagNo)) {
                                    skippedDuplicateCount += 1;
                                    return;
                                }

                                const item = this.extractInBoundingBox(
                                    coordItems,
                                    275,
                                    315,
                                    780,
                                    788,
                                );
                                const packRaw = this.extractInBoundingBox(
                                    coordItems,
                                    315,
                                    420,
                                    780,
                                    788,
                                );
                                const packing = packRaw.split(/\s+/)[0] || '';
                                const drawing = this.extractInBoundingBox(
                                    coordItems,
                                    175,
                                    310,
                                    762,
                                    770,
                                );
                                const process = this.extractInBoundingBox(
                                    coordItems,
                                    10,
                                    560,
                                    573,
                                    581,
                                );
                                const orderRegionText = this.extractInBoundingBox(
                                    coordItems,
                                    10,
                                    560,
                                    585,
                                    672,
                                );
                                const mfgno = this.extractOrderEntries(orderRegionText);

                                rawResults[start + offset] = {
                                    pageNumber: pdfPageNo - 1,
                                    sourcePdfPageIndex: pdfPageNo - 1,
                                    tagNo: bboxTagNo,
                                    item,
                                    packing,
                                    process,
                                    drawing,
                                    fileMfgNo: mfgno,
                                };
                                return;
                            }

                            // Fallback for non-standard / synthetic PDFs using coordinate-grouped lines
                            const lines = this.groupTextItemsByCoordinates(textContentObj.items);
                            const firstLine = lines[0]?.text ?? '';
                            const tagNo = firstLine.substring(0, 12).replace(/\s/g, '');

                            if (existingTags && tagNo && existingTags.has(tagNo)) {
                                skippedDuplicateCount += 1;
                                return;
                            }

                            const textContent = lines.map((line) => line.text).join('\n');
                            const mfgno = this.extractOrderEntries(textContent);
                            const itemno = this.extractItemPackingEntries(textContent);
                            const process = this.extractProcessListEntries(textContent);
                            const dwgno = this.extractDrawingEntries(textContent);

                            rawResults[start + offset] = {
                                pageNumber: pdfPageNo - 1,
                                sourcePdfPageIndex: pdfPageNo - 1,
                                tagNo,
                                item: itemno.item,
                                packing: itemno.itemPacking,
                                process: process ?? '',
                                drawing: dwgno ?? '',
                                fileMfgNo: mfgno,
                            };
                        } finally {
                            page.cleanup?.();
                        }
                    }),
                );
            }

            // Renumber kept pages sequentially 1..K to match output PDF page indices
            const keptPages: ExtractedPageData[] = [];
            for (const item of rawResults) {
                if (!item) continue;
                keptPages.push({
                    ...item,
                    pageNumber: keptPages.length + 1,
                });
            }

            return {
                totalPages,
                skippedDuplicateCount,
                pages: keptPages,
            };
        } finally {
            await parser.destroy();
        }
    }

    groupTextItemsByCoordinates(items: any[], yTolerance = 3): TextCoordLine[] {
        const coordItems: TextCoordItem[] = [];
        for (const raw of items ?? []) {
            if (!raw || typeof raw.str !== 'string') continue;
            const cleaned = raw.str.replace(/\u00a0/g, ' ');
            if (!cleaned.trim()) continue;
            const transform = Array.isArray(raw.transform) ? raw.transform : [1, 0, 0, 1, 0, 0];
            coordItems.push({
                str: cleaned,
                x: Number(transform[4] ?? 0),
                y: Number(transform[5] ?? 0),
                width: Number(raw.width ?? 0),
            });
        }

        // Sort top-to-bottom (higher y first in PDF coordinates), then left-to-right (lower x first)
        coordItems.sort((a, b) => {
            if (Math.abs(b.y - a.y) > yTolerance) {
                return b.y - a.y;
            }
            return a.x - b.x;
        });

        const lines: TextCoordLine[] = [];
        for (const item of coordItems) {
            const lastLine = lines[lines.length - 1];
            if (lastLine && Math.abs(lastLine.y - item.y) <= yTolerance) {
                lastLine.items.push(item);
            } else {
                lines.push({ y: item.y, text: '', items: [item] });
            }
        }

        for (const line of lines) {
            line.items.sort((a, b) => a.x - b.x);
            let joined = '';
            let prevEndX: number | null = null;
            for (const item of line.items) {
                const token = item.str.trim();
                if (!token) continue;
                if (prevEndX !== null && item.x - prevEndX > 2) {
                    joined += ' ';
                } else if (joined.length > 0 && !joined.endsWith(' ')) {
                    joined += ' ';
                }
                joined += token;
                prevEndX = item.x + (item.width || token.length * 4);
            }
            line.text = joined.trim();
        }

        return lines.filter((line) => line.text.length > 0);
    }

    extractOrderEntries(text: string): Array<{ orderNo: string; qty: number }> {
        const normalizedText = text.replace(/\r/g, '').replace(/\u00a0/g, ' ');
        const matches = [
            ...normalizedText.matchAll(/(?<![A-Z0-9])([A-Z0-9]{9})\s+(\d+)(?![A-Z0-9])/g),
        ];

        return matches.map(([, orderNo, qty]) => ({
            orderNo,
            qty: Number(qty),
        }));
    }

    extractProcessListEntries(text: string) {
        const normalizedLines = text
            .replace(/\r/g, '')
            .split('\n')
            .map((line) => line.replace(/\u00a0/g, ' ').trim())
            .filter(Boolean);

        const orderLinePattern = /^(?:[A-Z0-9]{9}\s+\d+\s*)+$/;
        const firstOrderLineIndex = normalizedLines.findIndex((line) =>
            orderLinePattern.test(line),
        );

        let processStartIndex = 0;
        if (firstOrderLineIndex >= 0) {
            processStartIndex = firstOrderLineIndex;
            while (
                processStartIndex < normalizedLines.length &&
                orderLinePattern.test(normalizedLines[processStartIndex])
            ) {
                processStartIndex += 1;
            }
        }
        const lineText = normalizedLines[processStartIndex];
        return lineText;
    }

    extractItemPackingEntries(text: string): ItemPackingInfo {
        const normalizedLines = text
            .replace(/\r/g, '')
            .split('\n')
            .map((line) => line.replace(/\u00a0/g, ' ').trim())
            .filter(Boolean);

        // Prefer line index 3 (standard layout), fallback to nearby header lines (1..6) if shifted
        const candidateIndices = [3, 2, 4, 1, 5, 6];
        for (const idx of candidateIndices) {
            const line = normalizedLines[idx];
            if (!line) continue;
            const match = line.match(this.itemPackingRegex);
            if (match) {
                const [, , item, itemPacking] = match;
                return { item, itemPacking };
            }
        }

        const fallbackLine = normalizedLines[3];
        if (!fallbackLine) {
            return { item: '', itemPacking: '' };
        }
        return { item: '', itemPacking: '', line: fallbackLine };
    }

    extractDrawingEntries(text: string) {
        const normalizedLines = text
            .replace(/\r/g, '')
            .split('\n')
            .map((line) => line.replace(/\u00a0/g, ' ').trim())
            .filter(Boolean);

        // Prefer line index 4 (standard layout), fallback to adjacent lines (3, 5, 6) if shifted
        const candidateIndices = [4, 5, 3, 6];
        for (const idx of candidateIndices) {
            const line = normalizedLines[idx];
            if (!line) continue;
            // Skip line that is purely an item-packing line if falling back
            if (idx !== 4 && this.itemPackingRegex.test(line)) continue;
            const match = line.match(this.drawingRegex);
            if (match) {
                return match[0];
            }
        }

        return '';
    }
}
