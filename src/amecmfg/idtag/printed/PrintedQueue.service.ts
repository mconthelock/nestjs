import * as fs from 'fs/promises';
import * as os from 'os';
import * as path from 'path';
import { randomUUID } from 'crypto';

import { Injectable, Inject, forwardRef } from '@nestjs/common';
import { PDFDocument, PDFImage, StandardFonts } from 'pdf-lib';
import { IdTagRepository } from './idtag.repository';
import { PrintedService, filesData, PdfProcessContext } from './printed.service';
import { PrintedImagesService } from './printedImage.service';
import { PrintedCnService } from './printedCn.service';
import { PrintedMergeService } from './printedMerge.service';
import { PrintedTopLabelService } from './printedTopLabel.service';
import { PrintedExtractService } from './printedExtract.service';

@Injectable()
export class PrintedQueueService {
    private readonly preCompressMinBytes = this.resolvePreCompressMinBytes(
        process.env.IDTAG_PRE_COMPRESS_MIN_MB,
    );

    constructor(
        @Inject(forwardRef(() => PrintedService))
        private readonly printed: PrintedService,
        private readonly repo: IdTagRepository,
        private readonly imgs: PrintedImagesService,
        private readonly cns: PrintedCnService,
        private readonly merge: PrintedMergeService,
        private readonly label: PrintedTopLabelService,
        private readonly extract: PrintedExtractService,
    ) {}

    private isVpcFile(folder?: string, filename?: string): boolean {
        return /vpc/i.test(folder || '') || /vpc/i.test(filename || '');
    }

    private resolvePreCompressMinBytes(raw?: string): number {
        const parsed = Number(raw);
        const mb = Number.isFinite(parsed) && parsed > 0 ? parsed : 20;
        return mb * 1024 * 1024;
    }

    private async markPdfJobFailed(fileId?: number) {
        if (!fileId) {
            return;
        }

        const maxAttempts = 3;
        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
            try {
                await this.repo.updateFiles({
                    FILES: fileId,
                    FILE_STATUS: 4,
                    PRINTED_DATE: null,
                    FILE_PRINTEDPAGE: 0,
                });
                return;
            } catch (error) {
                if (attempt === maxAttempts) {
                    await this.printed.writeLog(
                        `Failed to mark FILES_ID=${fileId} as FILE_STATUS=4 after ${maxAttempts} attempts`,
                        error instanceof Error ? error.message : String(error),
                    );
                    return;
                }
                await new Promise((r) => setTimeout(r, 500 * attempt));
            }
        }
    }

    async runPdfProcessJob(body: filesData & PdfProcessContext, jobId: string) {
        const localWorkDir =
            body.localWorkDir ||
            path.join(os.tmpdir(), 'idtag-jobs', `${Date.now()}-${randomUUID()}`);

        return this.printed.runWithPdfContext(
            {
                logFileName: body.logFileName,
                pdfDirectory: body.pdfDirectory,
                logBuffer: [],
                localWorkDir,
            },
            async () => {
                const totalStartTime = Date.now();
                this.printed.pdfJobStatusMap.set(jobId, {
                    ...(this.printed.pdfJobStatusMap.get(jobId) || {
                        jobId,
                        queuedAt: new Date().toISOString(),
                    }),
                    status: 'running',
                    message: 'Background processing is running',
                    startedAt: new Date().toISOString(),
                });

                try {
                    await fs.mkdir(localWorkDir, { recursive: true });
                    await this.printed.writeLog(
                        `[${jobId}] Single-pass background processing started (input=${body.inputPath})`,
                    );

                    // Step 1: Pre-compress on Local SSD if source PDF is large (> IDTAG_PRE_COMPRESS_MIN_MB)
                    let workingInputPath = body.inputPath;
                    let wasPreCompressed = false;
                    const inputStat = await fs.stat(body.inputPath);
                    if (inputStat.size >= this.preCompressMinBytes) {
                        const preGsStart = Date.now();
                        await this.printed.writeLog(
                            `[${jobId}] Step 1: Pre-compressing large PDF (${(inputStat.size / 1024 / 1024).toFixed(2)} MB) on local SSD`,
                        );
                        try {
                            workingInputPath = await this.merge.compressPdfWithGhostscript(
                                body.inputPath,
                                localWorkDir,
                            );
                            wasPreCompressed = true;
                            const preStat = await fs.stat(workingInputPath);
                            await this.printed.writeLog(
                                `[${jobId}] Step 1: Pre-compressed to ${(preStat.size / 1024 / 1024).toFixed(2)} MB in ${this.printed.formatElapsedTime(preGsStart)}`,
                            );
                        } catch (preGsError) {
                            await this.printed.writeLog(
                                `[${jobId}] Step 1: Pre-compress failed, continuing with original PDF`,
                                preGsError instanceof Error ? preGsError.message : String(preGsError),
                            );
                        }
                    }

                    // Step 2: Check existing PAGE_TAGs in same schedule for VPC delta deduplication, then extract
                    const readStart = Date.now();
                    let existingTags: Set<string> | undefined;
                    if (this.isVpcFile(body.folder, body.originalfilename)) {
                        existingTags = await this.repo.findExistingTagsBySchedule(
                            body.schd_number,
                            body.schd_txt,
                            body.schdp,
                            body.fileid,
                        );
                        if (existingTags.size > 0) {
                            await this.printed.writeLog(
                                `[${jobId}] Step 2: Loaded ${existingTags.size} existing schedule tags for VPC delta deduplication`,
                            );
                        }
                    }

                    const pdfBytes = await fs.readFile(workingInputPath);
                    const extracted = await this.extract.extractPagesFromPdfBuffer(
                        pdfBytes,
                        10,
                        existingTags,
                    );
                    const totalPages = extracted.totalPages;
                    const hasEndCover = totalPages >= 3;
                    // Output PDF keeps only non-duplicate data pages + end cover page
                    const finalTotalPages = extracted.pages.length + (hasEndCover ? 1 : 0);
                    await this.printed.writeLog(
                        `[${jobId}] Step 2: Extracted ${extracted.pages.length} new data pages (skipped ${extracted.skippedDuplicateCount} duplicate pages, source=${totalPages} pages) in ${this.printed.formatElapsedTime(readStart)}`,
                    );

                    // Step 3: Save header + pages + orders in a single transaction
                    const saveStart = Date.now();
                    const splitFilesData = extracted.pages.map((p) => ({
                        fileName: p.tagNo,
                        filePath: '',
                        pageNumber: p.pageNumber,
                        item: p.item,
                        packing: p.packing,
                        process: p.process,
                        drawing: p.drawing,
                        fileMfgNo: p.fileMfgNo,
                    }));
                    const dbdata: filesData = {
                        ...body,
                        pageCount: finalTotalPages,
                        splitFilesData,
                    };
                    const tagdata = await this.printed.saveTagsData(dbdata);
                    const fileID = tagdata.FILES;
                    await this.printed.writeLog(
                        `[${jobId}] Step 3: Saved DB records (FILES=${fileID}) in ${this.printed.formatElapsedTime(saveStart)}`,
                    );

                    // Step 4: Parallel pre-fetch all overlay views + AS400 First Lot
                    const queryStart = Date.now();
                    const [imageRows, cnRows, labelRows, firstLotMap] = await Promise.all([
                        this.repo.findAllImage({
                            filters: [
                                { field: 'FILES_ID', op: 'eq', value: fileID },
                                { field: 'PAGE_IMG', op: 'isNull' },
                            ],
                        }),
                        this.repo.findAllCn({
                            filters: [
                                { field: 'FILES_ID', op: 'eq', value: fileID },
                                { field: 'PAGE_CN', op: 'isNull' },
                            ],
                        }),
                        this.repo.findAllLabel({
                            filters: [{ field: 'FILES_ID', op: 'eq', value: fileID }],
                        }),
                        this.cns.getFirstLotMap(dbdata.bmdate),
                    ]);

                    const imageByPage = new Map<number, (typeof imageRows)[number]>();
                    for (const row of imageRows) {
                        const pageNum = Number(row.PAGE_NUM);
                        const imgName = String(row.DWG_IMG ?? '').trim();
                        if (imgName && !imageByPage.has(pageNum)) {
                            imageByPage.set(pageNum, { ...row, PAGE_NUM: pageNum, DWG_IMG: imgName });
                        }
                    }

                    const cnByPage = new Map<number, (typeof cnRows)[number]>();
                    for (const row of cnRows) {
                        const pageNum = Number(row.PAGE_NUM);
                        if (row.DOCNO != null && !cnByPage.has(pageNum)) {
                            cnByPage.set(pageNum, { ...row, PAGE_NUM: pageNum });
                        }
                    }

                    const labelByPage = new Map<number, (typeof labelRows)[number]>();
                    for (const row of labelRows) {
                        const pageNum = Number(row.PAGE_NUM);
                        if (!labelByPage.has(pageNum)) {
                            labelByPage.set(pageNum, { ...row, PAGE_NUM: pageNum });
                        }
                    }

                    // Preload unique thumbnail image bytes concurrently
                    const preloadedImages = await this.imgs.preloadImageAssets(
                        Array.from(imageByPage.values()).map((r) => r.DWG_IMG),
                    );
                    await this.printed.writeLog(
                        `[${jobId}] Step 4: Pre-fetched overlays (imgs=${imageByPage.size}, cn=${cnByPage.size}, labels=${labelByPage.size}, firstLots=${firstLotMap.size}, uniqueAssets=${preloadedImages.size}) in ${this.printed.formatElapsedTime(queryStart)}`,
                    );

                    // Step 5: Single-pass in-memory PDF overlay (Delta copyPages when duplicates were skipped)
                    const overlayStart = Date.now();
                    let pdfDoc: PDFDocument;
                    if (extracted.skippedDuplicateCount > 0) {
                        const sourceDoc = await PDFDocument.load(pdfBytes);
                        pdfDoc = await PDFDocument.create();
                        const keepIndices = extracted.pages.map((p) => p.sourcePdfPageIndex);
                        if (hasEndCover) {
                            keepIndices.push(totalPages - 1);
                        }
                        if (keepIndices.length > 0) {
                            const copied = await pdfDoc.copyPages(sourceDoc, keepIndices);
                            for (const copiedPage of copied) {
                                pdfDoc.addPage(copiedPage);
                            }
                        }
                    } else {
                        pdfDoc = await PDFDocument.load(pdfBytes);
                        // Remove start cover page (index 0); keep end cover page at last index
                        if (pdfDoc.getPageCount() > 1) {
                            pdfDoc.removePage(0);
                        }
                    }
                    const pages = pdfDoc.getPages();
                    const helveticaFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
                    const embeddedImageCache = new Map<string, PDFImage>();

                    const imgUpdatedPages: number[] = [];
                    const cnUpdatedPages: number[] = [];
                    let firstLotApplied = 0;
                    let labelApplied = 0;

                    for (const pageData of extracted.pages) {
                        const pageIdx = pageData.pageNumber - 1;
                        const page = pages[pageIdx];
                        if (!page) continue;

                        // 5a. Drawing Image + Weight Box
                        const imgRow = imageByPage.get(pageData.pageNumber);
                        if (imgRow?.DWG_IMG) {
                            try {
                                let embeddedImage = embeddedImageCache.get(imgRow.DWG_IMG);
                                if (!embeddedImage) {
                                    const asset = preloadedImages.get(imgRow.DWG_IMG);
                                    if (asset) {
                                        const created = await this.imgs.embedImageAsset(
                                            pdfDoc,
                                            asset,
                                        );
                                        if (created) {
                                            embeddedImage = created;
                                            embeddedImageCache.set(imgRow.DWG_IMG, created);
                                        }
                                    }
                                }
                                if (embeddedImage) {
                                    const weightText = `${imgRow.DWG_WEIGHT == null ? 0 : imgRow.DWG_WEIGHT} ${imgRow.DWG_WEIGHT_UNIT}/${imgRow.DWG_UNIT}`;
                                    await this.imgs.drawImageOnPage(
                                        page,
                                        embeddedImage,
                                        weightText,
                                        helveticaFont,
                                    );
                                    imgUpdatedPages.push(pageData.pageNumber);
                                }
                            } catch (error) {
                                await this.printed.writeLog(
                                    `[${jobId}] Error drawing image for tag ${pageData.tagNo}`,
                                    error instanceof Error ? error.message : String(error),
                                );
                            }
                        }

                        // 5b. CN No. & Send To
                        const cnRow = cnByPage.get(pageData.pageNumber);
                        if (cnRow && cnRow.DOCNO != null) {
                            try {
                                await this.cns.drawCnOnPage(
                                    page,
                                    {
                                        cnno: cnRow.DOCNO,
                                        sendto: cnRow.SENTTO,
                                        senddate: cnRow.PRDCTNAME,
                                    },
                                    helveticaFont,
                                );
                                cnUpdatedPages.push(pageData.pageNumber);
                            } catch (error) {
                                await this.printed.writeLog(
                                    `[${jobId}] Error drawing CN for tag ${pageData.tagNo}`,
                                    error instanceof Error ? error.message : String(error),
                                );
                            }
                        }

                        // 5c. First Lot
                        const firstLotText = firstLotMap.get(pageData.tagNo);
                        if (firstLotText) {
                            try {
                                await this.cns.drawFirstLotOnPage(
                                    page,
                                    firstLotText,
                                    helveticaFont,
                                );
                                firstLotApplied++;
                            } catch (error) {
                                await this.printed.writeLog(
                                    `[${jobId}] Error drawing First Lot for tag ${pageData.tagNo}`,
                                    error instanceof Error ? error.message : String(error),
                                );
                            }
                        }

                        // 5d. Urgent Watermark + Top/Bottom Label
                        const labelRow = labelByPage.get(pageData.pageNumber);
                        if (labelRow) {
                            try {
                                const applied = await this.label.drawLabelOnPage(
                                    page,
                                    labelRow,
                                    helveticaFont,
                                );
                                if (applied) labelApplied++;
                            } catch (error) {
                                await this.printed.writeLog(
                                    `[${jobId}] Error drawing Label for tag ${pageData.tagNo}`,
                                    error instanceof Error ? error.message : String(error),
                                );
                            }
                        }
                    }

                    await this.printed.writeLog(
                        `[${jobId}] Step 5: Single-pass overlays complete (img=${imgUpdatedPages.length}, cn=${cnUpdatedPages.length}, firstLot=${firstLotApplied}, label=${labelApplied}) in ${this.printed.formatElapsedTime(overlayStart)}`,
                    );

                    // Step 6: Save once to Local SSD
                    const savePdfStart = Date.now();
                    const localOutPath = path.join(localWorkDir, dbdata.filename);
                    const savedPdfBytes = await pdfDoc.save({ useObjectStreams: true });
                    await fs.writeFile(localOutPath, savedPdfBytes);
                    await this.printed.writeLog(
                        `[${jobId}] Step 6: Saved PDF (${(savedPdfBytes.length / 1024 / 1024).toFixed(2)} MB) to local SSD in ${this.printed.formatElapsedTime(savePdfStart)}`,
                    );

                    // Optional post-compress on Local SSD only if not already pre-compressed AND still large
                    let finalLocalPath = localOutPath;
                    if (!wasPreCompressed && savedPdfBytes.length >= this.preCompressMinBytes) {
                        const gsStart = Date.now();
                        finalLocalPath = await this.merge.compressPdfWithGhostscript(
                            localOutPath,
                            localWorkDir,
                        );
                        await this.printed.writeLog(
                            `[${jobId}] Step 6b: Post-compressed PDF on local SSD in ${this.printed.formatElapsedTime(gsStart)}`,
                        );
                    }

                    // Step 7: Single atomic copy to NAS output directory
                    const nasStart = Date.now();
                    await fs.mkdir(body.pdfDirectory, { recursive: true });
                    const finalNasPath = path.join(body.pdfDirectory, dbdata.originalfilename);
                    const tempNasPath = path.join(
                        body.pdfDirectory,
                        `.tmp-${jobId}-${dbdata.originalfilename}`,
                    );
                    await fs.copyFile(finalLocalPath, tempNasPath);
                    await fs.rename(tempNasPath, finalNasPath);
                    await this.printed.writeLog(
                        `[${jobId}] Step 7: Uploaded final PDF to NAS (${finalNasPath}) in ${this.printed.formatElapsedTime(nasStart)}`,
                    );

                    // Step 8: Bulk DB updates + allowPrint
                    const dbUpdateStart = Date.now();
                    if (imgUpdatedPages.length) {
                        await this.repo.bulkUpdatePagesByPageNums(fileID, imgUpdatedPages, {
                            PAGE_IMG: '1',
                        });
                    }
                    if (cnUpdatedPages.length) {
                        await this.repo.bulkUpdatePagesByPageNums(fileID, cnUpdatedPages, {
                            PAGE_CN: '1',
                        });
                    }
                    await this.allowPrint(
                        dbdata.folder,
                        dbdata.originalfilename,
                        fileID,
                        extracted.pages.length,
                    );
                    await this.printed.writeLog(
                        `[${jobId}] Step 8: Bulk DB updates & allowPrint done in ${this.printed.formatElapsedTime(dbUpdateStart)}`,
                    );

                    await this.printed.writeLog(
                        `[${jobId}] Total processing time ${this.printed.formatElapsedTime(totalStartTime)}`,
                    );
                    this.printed.pdfJobStatusMap.set(jobId, {
                        ...(this.printed.pdfJobStatusMap.get(jobId) || { jobId }),
                        status: 'completed',
                        message: 'Background processing completed',
                        finishedAt: new Date().toISOString(),
                        totalPages: finalTotalPages,
                        fileId: fileID,
                    });
                    return;
                } catch (error) {
                    this.printed.pdfJobStatusMap.set(jobId, {
                        ...(this.printed.pdfJobStatusMap.get(jobId) || { jobId }),
                        status: 'failed',
                        message: 'Background processing failed',
                        finishedAt: new Date().toISOString(),
                        error: error instanceof Error ? error.message : String(error),
                    });
                    await this.markPdfJobFailed(body.fileid);
                    await this.printed.writeLog(
                        `[${jobId}] Background processing failed`,
                        error instanceof Error ? error.message : String(error),
                    );
                    return;
                } finally {
                    await this.printed.flushLogs(body.logFileName).catch(() => undefined);
                    await fs.rm(localWorkDir, { recursive: true, force: true }).catch(() => undefined);
                }
            },
        );
    }

    private async allowPrint(folder: string, filename: string, filesId: number, dataPageCount: number) {
        // 0 => On process
        // 1 => Hold
        // 2 => Pending Print
        // 3 => Printed
        // 4 => Error
        const data = await this.repo.findAllList({
            filters: [
                {
                    field: 'MST_DIR',
                    op: 'eq',
                    value: `TAG${folder}`,
                },
                {
                    field: 'MST_FILE',
                    op: 'eq',
                    value: filename.replace(/\.pdf$/i, ''),
                },
                { field: 'MST_STATUS', op: 'eq', value: '0' },
            ],
        });
        const status: number = data.length > 0 ? 1 : 2;
        await this.repo.updateFiles({
            FILES: filesId,
            FILE_STATUS: 2, // Manual update เป็น 2 ก่อน รอ PP พร้อมใส่ข้อมูล NC
        });
        if (status === 1 && dataPageCount > 0) {
            await this.repo.bulkUpdateAllPages(filesId, { PAGE_NC: '0' }, dataPageCount);
        }
    }
}
