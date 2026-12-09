import {
    Injectable,
    BadRequestException,
    InternalServerErrorException,
    Logger,
} from '@nestjs/common';
import * as ExcelJS from 'exceljs';
import { PDFParse } from 'pdf-parse';
import sharp from 'sharp';
import { FormattedPageResult, OcrExtractResponse } from './dto/ocr-response.dto';
import { OcrLayoutHelper } from './ocr-layout.helper';

export interface ExtractOptions {
    mode?: 'document' | 'photo'; // 'photo' สำหรับภาพถ่ายมือถือ (เปิด Dewarp)
    forceOcr?: boolean; // true = บังคับเข้า Python OCR แม้จะเป็น Digital PDF
    includeDetails?: boolean; // true = ส่งพิกัด rows/box ละเอียดกลับไปด้วย (สำหรับ Debug)
}

@Injectable()
export class OcrService {
    private readonly logger = new Logger(OcrService.name);
    private readonly ocrServiceUrl = process.env.OCR_SERVICE_URL || 'http://127.0.0.1:8001';
    private readonly timeoutMs = Number(process.env.OCR_TIMEOUT_MS || 30000);

    /**
     * เมธอดหลัก: รับไฟล์จาก Controller หรือจาก Service อื่น (PO / Warehouse)
     */
    async extractDocument(
        file: Express.Multer.File,
        options: ExtractOptions = {},
    ): Promise<OcrExtractResponse> {
        if (!file || !file.buffer?.length) {
            throw new BadRequestException('กรุณาแนบไฟล์เอกสาร');
        }

        const startTime = Date.now();
        // แก้ปัญหาชื่อไฟล์ภาษาไทยเพี้ยนจาก Multer (latin1 -> utf8)
        const filename = this.decodeThaiFilename(file.originalname);
        const ext = filename.split('.').pop()?.toLowerCase() || '';
        const mode = options.mode || 'document';

        this.logger.log(
            `Start extract: ${filename} (${(file.size / 1024).toFixed(1)} KB, mode=${mode})`,
        );

        // ---------------------------------------------------------
        // เส้นทางที่ 1: ไฟล์ Excel -> อ่านตรงด้วย ExcelJS (ไม่ต้องยิง Python)
        // ---------------------------------------------------------
        if (ext === 'xls') {
            throw new BadRequestException(
                'ไม่รองรับไฟล์ .xls รุ่นเก่า กรุณาบันทึกเป็น .xlsx แล้วอัปโหลดใหม่อีกครั้ง',
            );
        }
        if (ext === 'xlsx') {
            return this.handleExcel(file.buffer, filename, startTime);
        }

        // ---------------------------------------------------------
        // เส้นทางที่ 2: Digital PDF -> ลองดึง Text ก่อน (ถ้าไม่เพี้ยน ไม่ต้องยิง Python)
        // ---------------------------------------------------------
        if (ext === 'pdf' && !options.forceOcr) {
            const digitalRes = await this.tryHandleDigitalPdf(file.buffer, filename, startTime);
            if (digitalRes) return digitalRes;
        }

        // ---------------------------------------------------------
        // เส้นทางที่ 3: รูปภาพ หรือ Scanned PDF -> ย่อภาพ + ยิง Python OCR Sidecar
        // ---------------------------------------------------------
        const isImage = ['jpg', 'jpeg', 'png', 'webp'].includes(ext);
        let uploadBuffer = file.buffer;
        let uploadMime = file.mimetype || 'application/octet-stream';
        let uploadName = filename;

        if (isImage) {
            // หมุนภาพตาม EXIF จากกล้องมือถือ และย่อความกว้างไม่เกิน 1800px เพื่อให้ OCR เร็วขึ้น 3-5 เท่า
            uploadBuffer = await sharp(file.buffer)
                .rotate()
                .resize({ width: 1800, withoutEnlargement: true })
                .jpeg({ quality: 88 })
                .toBuffer();
            uploadMime = 'image/jpeg';
            uploadName = filename.replace(/\.[^.]+$/, '.jpg');
        }

        // ยิงไปที่ Python Sidecar (ตอนขึ้น Production ค่อยเปลี่ยนบรรทัดนี้ให้ส่งผ่าน BullMQ Queue)
        const rawOcrRes = await this.sendToPythonOcr(uploadBuffer, uploadName, uploadMime, mode);

        // ---------------------------------------------------------
        // ขั้นตอนแปลงผลลัพธ์ดิบ -> ตารางที่อ่านและใช้งานง่าย (OcrLayoutHelper)
        // ---------------------------------------------------------
        const formattedPages: FormattedPageResult[] = (rawOcrRes.pages || []).map((p: any) => {
            const formatted = OcrLayoutHelper.formatPage(p.lines || []);
            return {
                page: p.page,
                avgConfidence: Number(p.avg_confidence ?? 0),
                detectedSkewDeg: formatted.detectedSkewDeg,
                layoutText: formatted.layoutText,
                tableMatrix: formatted.tableMatrix,
                ...(options.includeDetails ? { rows: formatted.rows } : {}),
            };
        });

        const fullLayoutText = formattedPages
            .map((p) => p.layoutText)
            .join('\n--- PAGE BREAK ---\n');

        const allMatrix = formattedPages.flatMap((p) => p.tableMatrix);

        return {
            success: true,
            source: 'LOCAL_OCR',
            filename,
            pageCount: formattedPages.length,
            avgConfidence: Number(rawOcrRes.avg_confidence ?? 0),
            elapsedMs: Date.now() - startTime,
            detectedSkewDeg: formattedPages[0]?.detectedSkewDeg ?? 0,
            quickFields: this.extractQuickFields(allMatrix, fullLayoutText),
            layoutText: fullLayoutText,
            tableMatrix: allMatrix,
            pages: formattedPages,
        };
    }

    /**
     * ส่งไฟล์ไปยัง Python OCR Sidecar (POST /extract)
     */
    private async sendToPythonOcr(
        buffer: Buffer,
        filename: string,
        mimeType: string,
        mode: 'document' | 'photo',
    ): Promise<any> {
        const formData = new FormData();
        // ใช้ Uint8Array เพื่อรองรับ TypeScript strict mode กับ Node 18+ Blob
        const blob = new Blob([new Uint8Array(buffer)], { type: mimeType });
        formData.append('file', blob, filename);
        formData.append('mode', mode);

        try {
            const response = await fetch(`${this.ocrServiceUrl}/extract`, {
                method: 'POST',
                body: formData,
                signal: AbortSignal.timeout(this.timeoutMs),
            });

            if (!response.ok) {
                const errBody = await response.text();
                this.logger.error(`Python OCR Error ${response.status}: ${errBody}`);
                throw new InternalServerErrorException(
                    `OCR Service ตอบกลับผิดพลาด (${response.status})`,
                );
            }

            return await response.json();
        } catch (error: any) {
            if (error instanceof InternalServerErrorException) throw error;
            this.logger.error(`Cannot connect to Python OCR Sidecar: ${error.message}`);
            throw new InternalServerErrorException(
                'ไม่สามารถเชื่อมต่อระบบ OCR ได้ กรุณาตรวจสอบว่า Python Sidecar กำลังทำงานอยู่',
            );
        }
    }

    /** อ่านไฟล์ Excel (.xlsx) ทุก Sheet และแปลงเป็นรูปแบบเดียวกัน (layoutText + tableMatrix) */
    private async handleExcel(
        buffer: Buffer,
        filename: string,
        startTime: number,
    ): Promise<OcrExtractResponse> {
        const workbook = new ExcelJS.Workbook();
        try {
            await workbook.xlsx.load(buffer as any);
        } catch (error: any) {
            this.logger.warn(`Failed to parse Excel ${filename}: ${error.message}`);
            throw new BadRequestException(
                'ไม่สามารถอ่านไฟล์ Excel ได้ กรุณาตรวจสอบว่าไฟล์เป็น .xlsx ที่ไม่เสียหาย',
            );
        }

        const pages: FormattedPageResult[] = workbook.worksheets.map((sheet, idx) => {
            const sheetMatrix: string[][] = [];
            sheet.eachRow((row) => {
                const rawValues = Array.isArray(row.values) ? row.values.slice(1) : [];
                const cells = rawValues.map((cell) => this.extractExcelCellValue(cell));

                // ตัดช่องว่างท้ายแถวออก แต่ยังคงตำแหน่งคอลัมน์ด้านหน้า/ตรงกลางไว้
                while (cells.length > 0 && cells[cells.length - 1] === '') {
                    cells.pop();
                }

                if (cells.some((v) => v.length > 0)) {
                    sheetMatrix.push(cells);
                }
            });

            const sheetLayoutText = sheetMatrix.map((r) => r.join(' | ')).join('\n');
            return {
                page: idx + 1,
                avgConfidence: 1.0,
                detectedSkewDeg: 0,
                layoutText: sheetLayoutText,
                tableMatrix: sheetMatrix,
            };
        });

        const tableMatrix = pages.flatMap((p) => p.tableMatrix);
        const layoutText = pages
            .map((p) => p.layoutText)
            .filter(Boolean)
            .join('\n--- PAGE BREAK ---\n');

        return {
            success: true,
            source: 'EXCEL',
            filename,
            pageCount: pages.length,
            avgConfidence: 1.0,
            elapsedMs: Date.now() - startTime,
            detectedSkewDeg: 0,
            quickFields: this.extractQuickFields(tableMatrix, layoutText),
            layoutText,
            tableMatrix,
            pages,
        };
    }

    private extractExcelCellValue(cell: unknown): string {
        if (cell === null || cell === undefined) return '';
        if (cell instanceof Date) return cell.toISOString();
        if (typeof cell === 'object') {
            const obj = cell as Record<string, any>;
            if ('result' in obj) return String(obj.result ?? '').trim();
            if ('richText' in obj && Array.isArray(obj.richText)) {
                return obj.richText.map((part: any) => String(part?.text ?? '')).join('').trim();
            }
            if ('text' in obj) return String(obj.text ?? '').trim();
        }
        return String(cell).trim();
    }

    /** ลองอ่าน Digital PDF ตรง ๆ ก่อน หากข้อความครบและไม่เพี้ยนไม่ต้องเข้า OCR */
    private async tryHandleDigitalPdf(
        buffer: Buffer,
        filename: string,
        startTime: number,
    ): Promise<OcrExtractResponse | null> {
        let parser: PDFParse | null = null;
        try {
            parser = new PDFParse({ data: buffer });
            const parsed = await parser.getText();
            const rawText = (parsed.text || '').trim();

            // เช็คว่ามีอักขระเสีย (Font Encoding เพี้ยน) เกิน 2% หรือไม่
            const badCharRatio =
                (rawText.match(/\uFFFD/g)?.length || 0) / Math.max(rawText.length, 1);

            if (rawText.length >= 60 && badCharRatio < 0.02) {
                const rawPages =
                    parsed.pages && parsed.pages.length > 0
                        ? parsed.pages
                        : [{ num: 1, text: rawText }];

                const pages: FormattedPageResult[] = rawPages.map((p, idx) => {
                    const lines = (p.text || '')
                        .split(/\r?\n/)
                        .map((l: string) => l.trim())
                        .filter(Boolean);

                    // แยกคอลัมน์คร่าว ๆ ด้วยช่องว่างตั้งแต่ 2 ช่องขึ้นไป หรือ Tab
                    const pageMatrix = lines.map((line: string) =>
                        line
                            .split(/\t|\s{2,}/)
                            .map((c) => c.trim())
                            .filter(Boolean),
                    );
                    const pageLayoutText = pageMatrix.map((r) => r.join(' | ')).join('\n');

                    return {
                        page: p.num || idx + 1,
                        avgConfidence: 1.0,
                        detectedSkewDeg: 0,
                        layoutText: pageLayoutText,
                        tableMatrix: pageMatrix,
                    };
                });

                const tableMatrix = pages.flatMap((p) => p.tableMatrix);
                const layoutText = pages
                    .map((p) => p.layoutText)
                    .filter(Boolean)
                    .join('\n--- PAGE BREAK ---\n');

                return {
                    success: true,
                    source: 'DIGITAL_PDF',
                    filename,
                    pageCount: parsed.total || pages.length,
                    avgConfidence: 1.0,
                    elapsedMs: Date.now() - startTime,
                    detectedSkewDeg: 0,
                    quickFields: this.extractQuickFields(tableMatrix, layoutText),
                    layoutText,
                    tableMatrix,
                    pages,
                };
            }
        } catch (error: any) {
            this.logger.warn(
                `Digital PDF parse failed for ${filename} (${error?.message || error}), fallback to OCR`,
            );
        } finally {
            await parser?.destroy().catch(() => undefined);
        }
        return null;
    }

    /** ดึงฟิลด์สำคัญเบื้องต้นด้วย Anchor (ใช้ได้ทั้ง PO และ Invoice) */
    private extractQuickFields(tableMatrix: string[][], fullText: string) {
        return {
            poNo: OcrLayoutHelper.findValueRightOf(tableMatrix, [
                'po no',
                'p/o no',
                'p.o. no',
                'เลขที่ใบสั่งซื้อ',
                'ใบสั่งซื้อเลขที่',
                'อ้างอิง po',
            ]),
            invoiceNo: OcrLayoutHelper.findValueRightOf(tableMatrix, [
                'invoice no',
                'inv no',
                'tax invoice no',
                'เลขที่ใบกำกับภาษี',
                'เลขที่เอกสาร',
                'เลขที่บิล',
            ]),
            taxId: OcrLayoutHelper.findTaxId(fullText),
        };
    }

    private decodeThaiFilename(name: string): string {
        if (!name || /[\u0E00-\u0E7F]/.test(name)) {
            return name;
        }
        try {
            const decoded = Buffer.from(name, 'latin1').toString('utf8');
            return decoded.includes('\uFFFD') ? name : decoded;
        } catch {
            return name;
        }
    }
}
