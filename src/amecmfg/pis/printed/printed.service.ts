import * as fs from 'fs/promises';
import { createReadStream, createWriteStream } from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as zlib from 'zlib';
import { randomUUID } from 'crypto';
import { pipeline } from 'stream/promises';
import { spawn } from 'child_process';

import { PDFParse } from 'pdf-parse';
import { PDFDocument, PageSizes, StandardFonts, rgb } from 'pdf-lib';

import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { AsyncLocalStorage } from 'async_hooks';
import { FileLoggerService } from 'src/common/services/file-logger/file-logger.service';
import { moveFileFromMulter } from 'src/common/utils/files.utils';
import { resolveGhostscriptCommand, writeLineBox } from 'src/common/helpers/file-pdf.helper';
import { PisRepository } from './pis.repository';
import { SearchPisFilesDto } from './dto/search-pis-file.dto';

export interface PdfProcessContext {
    logFileName: string;
    pdfDirectory: string;
    logBuffer?: string[];
    localWorkDir?: string;
}

export interface PisExtractedPage {
    fileName: string;
    filePath: string;
    pageNumber: number;
    mfgno: string;
    packno: string;
}

export interface filesData {
    bmdate: Date;
    folder: string;
    originalfilename: string;
    filename: string;
    pageCount: number;
    schd_number: string;
    schd_txt: string;
    schdp: string;
    fileid?: number;
    inputPath?: string;
    localWorkDir?: string;
    parentFileId?: number;
    splitFilesData?: PisExtractedPage[];
}

export interface PdfJobStatus {
    jobId: string;
    status: 'queued' | 'running' | 'completed' | 'failed' | 'not_found';
    message: string;
    data?: any;
    queuedAt?: string;
    startedAt?: string;
    finishedAt?: string;
    totalPages?: number;
    fileId?: number;
    error?: string;
}

@Injectable()
export class PrintedService implements OnModuleInit {
    private readonly logger = new Logger(PrintedService.name);
    private readonly pdfContext = new AsyncLocalStorage<PdfProcessContext>();
    public readonly pdfJobStatusMap = new Map<string, PdfJobStatus>();
    private readonly maxParallelPdfJobs = this.resolveMaxParallelPdfJobs(
        process.env.IDTAG_PDF_MAX_CONCURRENT_JOBS,
    );
    private readonly preCompressMinBytes = this.resolvePreCompressMinBytes(
        process.env.IDTAG_PRE_COMPRESS_MIN_MB,
    );
    private readonly jobStatusTtlMs = 2 * 60 * 60 * 1000;
    private activePdfJobs = 0;
    private readonly pendingPdfJobs: Array<() => Promise<void>> = [];

    constructor(
        private readonly fileLogger: FileLoggerService,
        private readonly repo: PisRepository,
    ) {}

    async onModuleInit() {
        try {
            const recovered = await this.repo.markStuckPendingFilesAsError();
            if (recovered > 0) {
                this.logger.warn(
                    `Recovered ${recovered} orphaned PIS PDF job(s) stuck in FILE_STATUS=0 -> FILE_STATUS=4`,
                );
            }
        } catch (error) {
            this.logger.warn(
                `Skip orphaned PIS PDF recovery on startup: ${error instanceof Error ? error.message : String(error)}`,
            );
        }
    }

    private resolvePreCompressMinBytes(raw?: string): number {
        const parsed = Number(raw);
        const mb = Number.isFinite(parsed) && parsed > 0 ? parsed : 20;
        return mb * 1024 * 1024;
    }

    async setPdfPath(data): Promise<PdfProcessContext> {
        const file = String(data.filename ?? '').replace(/\.pdf$/i, '');
        const pdfDirectory = path.join(
            process.env.IDTAG_FILE_PATH,
            `PRINTPIS/`,
            `${data.schd_txt}${data.schd_p}/`,
            `${file}/`,
        );
        await fs.mkdir(pdfDirectory, { recursive: true });
        const logFileName = `PIS/${data.schd_txt}${data.schd_p}/${file}.log`;
        return {
            logFileName,
            pdfDirectory,
        };
    }

    async writeLog(message: string, error?: unknown, logFileName?: string) {
        const context = this.pdfContext.getStore();
        if (!logFileName && context?.logBuffer) {
            const errSuffix =
                error !== undefined && error !== null && error !== ''
                    ? ` | error=${error instanceof Error ? error.message : String(error)}`
                    : '';
            context.logBuffer.push(`[${new Date().toISOString()}] ${message}${errSuffix}`);
            return;
        }

        const targetLogFileName = logFileName ?? context?.logFileName;
        if (!targetLogFileName) {
            return;
        }
        await this.fileLogger.log(message, {
            fileName: targetLogFileName,
            error,
        });
    }

    async flushLogs(logFileName?: string) {
        const context = this.pdfContext.getStore();
        const targetLogFileName = logFileName ?? context?.logFileName;
        if (!targetLogFileName || !context?.logBuffer?.length) {
            return;
        }
        const combined = context.logBuffer.splice(0, context.logBuffer.length).join('\n');
        await this.fileLogger.log(combined, {
            fileName: targetLogFileName,
        });
    }

    private pruneExpiredJobStatuses() {
        const cutoff = Date.now() - this.jobStatusTtlMs;
        for (const [jobId, info] of this.pdfJobStatusMap.entries()) {
            if (info.status === 'completed' || info.status === 'failed') {
                const finishedMs = info.finishedAt ? Date.parse(info.finishedAt) : 0;
                if (finishedMs > 0 && finishedMs < cutoff) {
                    this.pdfJobStatusMap.delete(jobId);
                }
            }
        }
    }

    formatElapsedTime(startTime: number) {
        const elapsed = Date.now() - startTime;
        const minutes = Math.floor(elapsed / 60000);
        const seconds = Math.floor((elapsed % 60000) / 1000);
        const ms = elapsed % 1000;
        if (minutes > 0) return `${minutes} min ${seconds} sec ${ms} ms`;
        if (seconds > 0) return `${seconds} sec ${ms} ms`;
        return `${ms} ms`;
    }

    private resolveMaxParallelPdfJobs(raw?: string): number {
        const fallback = 3;
        if (!raw) {
            return fallback;
        }

        const parsed = Number(raw);
        if (!Number.isFinite(parsed)) {
            return fallback;
        }

        const rounded = Math.floor(parsed);
        return Math.min(5, Math.max(3, rounded));
    }

    private enqueuePdfProcessJob(task: () => Promise<void>): void {
        this.pendingPdfJobs.push(task);
        this.runPendingPdfJobs();
    }

    private runPendingPdfJobs(): void {
        while (this.activePdfJobs < this.maxParallelPdfJobs && this.pendingPdfJobs.length > 0) {
            const nextTask = this.pendingPdfJobs.shift();
            if (!nextTask) {
                return;
            }

            this.activePdfJobs += 1;
            void nextTask().finally(() => {
                this.activePdfJobs -= 1;
                this.runPendingPdfJobs();
            });
        }
    }

    runWithPdfContext<T>(context: PdfProcessContext, callback: () => Promise<T>): Promise<T> {
        return this.pdfContext.run(context, callback);
    }

    private isGzipUpload(file: Express.Multer.File): boolean {
        return (
            file.originalname.toLowerCase().endsWith('.gz') ||
            file.mimetype === 'application/gzip' ||
            file.mimetype === 'application/x-gzip'
        );
    }

    private async prepareLocalPdfFromMulter(
        file: Express.Multer.File,
        localWorkDir: string,
        storedPdfName: string,
    ): Promise<string> {
        await fs.mkdir(localWorkDir, { recursive: true });
        const targetPath = path.join(localWorkDir, storedPdfName);

        if (this.isGzipUpload(file)) {
            try {
                await pipeline(
                    createReadStream(file.path),
                    zlib.createGunzip(),
                    createWriteStream(targetPath),
                );
            } finally {
                await fs.rm(file.path, { force: true }).catch(() => undefined);
            }
            return targetPath;
        }

        const moved = await moveFileFromMulter({
            file,
            destination: localWorkDir,
            newName: storedPdfName,
        });
        return moved.path;
    }

    private async markPdfJobFailed(fileId?: number) {
        if (!fileId) return;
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
                    await this.writeLog(
                        `Failed to mark PIS FILES_ID=${fileId} as FILE_STATUS=4 after ${maxAttempts} attempts`,
                        error instanceof Error ? error.message : String(error),
                    );
                    return;
                }
                await new Promise((r) => setTimeout(r, 500 * attempt));
            }
        }
    }

    async processPdfDocument(
        body: {
            schd_number: string;
            schd_txt: string;
            schd_p: string;
            bmdate: string;
        },
        files: Express.Multer.File[],
    ) {
        this.pruneExpiredJobStatuses();
        const queuedJobs: {
            jobId: string;
            data?: any;
        }[] = [];

        for (const file of files) {
            const isGzip = this.isGzipUpload(file);
            const originalPdfName = isGzip
                ? file.originalname.replace(/\.gz$/i, '')
                : file.originalname;
            const storedPdfName = `${Date.now()}-${Math.round(Math.random() * 1e9)}.pdf`;

            const pdfContext = await this.setPdfPath({
                ...body,
                filename: originalPdfName,
            });
            const localWorkDir = path.join(os.tmpdir(), 'pis-jobs', `${Date.now()}-${randomUUID()}`);
            const localInputPath = await this.prepareLocalPdfFromMulter(
                file,
                localWorkDir,
                storedPdfName,
            );

            // Defer PDFDocument.load() to background job so HTTP upload returns immediately
            const dbData: filesData = {
                bmdate: new Date(body.bmdate),
                folder: null,
                originalfilename: originalPdfName,
                filename: storedPdfName,
                pageCount: 0,
                schd_number: body.schd_number,
                schd_txt: body.schd_txt,
                schdp: body.schd_p,
            };
            const pisFiles = await this.saveTagsData(dbData);

            const jobId = `pis_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
            this.pdfJobStatusMap.set(jobId, {
                jobId,
                data: pisFiles,
                status: 'queued',
                message: 'PDF job is queued',
                queuedAt: new Date().toISOString(),
            });
            queuedJobs.push({ jobId, data: pisFiles });

            this.enqueuePdfProcessJob(async () => {
                try {
                    await this.runPdfProcessJob(
                        {
                            ...dbData,
                            fileid: pisFiles.FILES,
                            inputPath: localInputPath,
                            localWorkDir,
                            pdfDirectory: pdfContext.pdfDirectory,
                            logFileName: pdfContext.logFileName,
                        },
                        jobId,
                    );
                } catch (error) {
                    this.pdfJobStatusMap.set(jobId, {
                        ...(this.pdfJobStatusMap.get(jobId) || {
                            jobId,
                            queuedAt: new Date().toISOString(),
                        }),
                        status: 'failed',
                        message: 'Background queue failed',
                        finishedAt: new Date().toISOString(),
                        error: error instanceof Error ? error.message : String(error),
                    });
                    await this.markPdfJobFailed(pisFiles?.FILES);
                    await this.writeLog(
                        `[${jobId}] Background queue error`,
                        error instanceof Error ? error.message : String(error),
                        pdfContext.logFileName,
                    );
                }
            });
        }
        return {
            status: 'queued',
            total: queuedJobs.length,
            data: queuedJobs,
        };
    }

    private groupTextItemsByCoordinates(items: any[], yTolerance = 3): string[] {
        const coordItems: Array<{ str: string; x: number; y: number; width: number }> = [];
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

        coordItems.sort((a, b) =>
            Math.abs(b.y - a.y) > yTolerance ? b.y - a.y : a.x - b.x,
        );

        const lines: Array<{ y: number; items: typeof coordItems }> = [];
        for (const item of coordItems) {
            const last = lines[lines.length - 1];
            if (last && Math.abs(last.y - item.y) <= yTolerance) {
                last.items.push(item);
            } else {
                lines.push({ y: item.y, items: [item] });
            }
        }

        return lines
            .map((line) =>
                line.items
                    .sort((a, b) => a.x - b.x)
                    .map((it) => it.str.trim())
                    .filter(Boolean)
                    .join(' '),
            )
            .filter(Boolean);
    }

    async extractPisPagesSinglePass(
        pdfBytes: Uint8Array | Buffer,
        concurrency = 10,
    ): Promise<{ totalPages: number; pages: PisExtractedPage[] }> {
        const data = Uint8Array.from(pdfBytes);
        const parser = new PDFParse({ data });
        try {
            const pdfDoc = await (parser as any).load();
            const totalPages: number = pdfDoc.numPages;
            const pdfPageNumbers: number[] = [];
            // PIS skips cover page 0 (pdfPageNo=1) and processes pages 2..totalPages
            for (let pdfPageNo = 2; pdfPageNo <= totalPages; pdfPageNo++) {
                pdfPageNumbers.push(pdfPageNo);
            }

            const results: PisExtractedPage[] = new Array(pdfPageNumbers.length);
            const batchSize = Math.max(1, concurrency);

            for (let start = 0; start < pdfPageNumbers.length; start += batchSize) {
                const slice = pdfPageNumbers.slice(start, start + batchSize);
                await Promise.all(
                    slice.map(async (pdfPageNo, offset) => {
                        const page = await pdfDoc.getPage(pdfPageNo);
                        try {
                            const tc = await page.getTextContent();
                            const lines = this.groupTextItemsByCoordinates(tc.items);
                            const pageorder = lines[3] ?? '';
                            const pageorderData = pageorder.replace(/\s+/g, '');
                            const mfgno = pageorderData.substring(0, 11).replace(/-/g, '');
                            const packno = pageorderData.substring(11, 17).replace(/-/g, '');
                            const pageNumber = pdfPageNo - 1;
                            const newFileName = `${mfgno}-${packno}-${pageNumber}.pdf`;

                            results[start + offset] = {
                                fileName: newFileName,
                                filePath: '',
                                pageNumber,
                                mfgno,
                                packno,
                            };
                        } finally {
                            page.cleanup?.();
                        }
                    }),
                );
            }

            return { totalPages, pages: results };
        } finally {
            await parser.destroy();
        }
    }

    async runPdfProcessJob(body: filesData & PdfProcessContext, jobId: string) {
        const localWorkDir =
            body.localWorkDir ||
            path.join(os.tmpdir(), 'pis-jobs', `${Date.now()}-${randomUUID()}`);

        return this.runWithPdfContext(
            {
                logFileName: body.logFileName,
                pdfDirectory: body.pdfDirectory,
                logBuffer: [],
                localWorkDir,
            },
            async () => {
                const totalStartTime = Date.now();
                this.pdfJobStatusMap.set(jobId, {
                    ...(this.pdfJobStatusMap.get(jobId) || {
                        jobId,
                        queuedAt: new Date().toISOString(),
                    }),
                    status: 'running',
                    message: 'Background processing is running',
                    startedAt: new Date().toISOString(),
                });

                try {
                    await fs.mkdir(localWorkDir, { recursive: true });
                    await this.writeLog(
                        `[${jobId}] Single-pass PIS processing started (input=${body.inputPath})`,
                    );

                    // Step 1: Pre-compress on Local SSD if source PDF is large
                    let workingInputPath = body.inputPath;
                    let wasPreCompressed = false;
                    const inputStat = await fs.stat(body.inputPath);
                    if (inputStat.size >= this.preCompressMinBytes) {
                        const preGsStart = Date.now();
                        await this.writeLog(
                            `[${jobId}] Step 1: Pre-compressing large PIS PDF (${(inputStat.size / 1024 / 1024).toFixed(2)} MB) on local SSD`,
                        );
                        try {
                            workingInputPath = await this.compressPdfWithGhostscript(
                                body.inputPath,
                                localWorkDir,
                            );
                            wasPreCompressed = true;
                            await this.writeLog(
                                `[${jobId}] Step 1: Pre-compressed in ${this.formatElapsedTime(preGsStart)}`,
                            );
                        } catch (preGsError) {
                            await this.writeLog(
                                `[${jobId}] Step 1: Pre-compress failed, continuing with original PDF`,
                                preGsError instanceof Error ? preGsError.message : String(preGsError),
                            );
                        }
                    }

                    // Step 2: Single-pass text extraction
                    const extractStart = Date.now();
                    const pdfBytes = await fs.readFile(workingInputPath);
                    const extracted = await this.extractPisPagesSinglePass(pdfBytes);
                    const pageCount = extracted.totalPages;
                    if (pageCount < 2) {
                        throw new Error(`PIS PDF has fewer than 2 pages (${pageCount})`);
                    }
                    const finalPageCount = pageCount - 1;
                    await this.writeLog(
                        `[${jobId}] Step 2: Extracted ${extracted.pages.length} PIS pages (source=${pageCount}) in ${this.formatElapsedTime(extractStart)}`,
                    );

                    // Step 3: Save header + pages in a single transaction
                    const saveStart = Date.now();
                    const dbdata: filesData = {
                        ...body,
                        pageCount: finalPageCount,
                        splitFilesData: extracted.pages,
                    };
                    const fileData = await this.saveTagsData(dbdata);
                    const fileID = fileData.FILES;
                    await this.writeLog(
                        `[${jobId}] Step 3: Saved PIS DB records (FILES=${fileID}) in ${this.formatElapsedTime(saveStart)}`,
                    );

                    // Step 4: Query label view once and build Map keyed by Number(PAGE_NUM)
                    const labelRows = await this.repo.findAllLabel({
                        filters: [{ field: 'FILES_ID', op: 'eq', value: fileID }],
                    });
                    const labelByPage = new Map<number, (typeof labelRows)[number]>();
                    for (const row of labelRows) {
                        const pageNum = Number(row.PAGE_NUM);
                        if (!labelByPage.has(pageNum)) {
                            labelByPage.set(pageNum, { ...row, PAGE_NUM: pageNum });
                        }
                    }

                    // Step 5: Single-pass A4 scaling + Label overlays in memory
                    const renderStart = Date.now();
                    const sourceDoc = await PDFDocument.load(pdfBytes);
                    const outputDoc = await PDFDocument.create();
                    const helveticaFont = await outputDoc.embedFont(StandardFonts.Helvetica);
                    const [a4Width, a4Height] = PageSizes.A4;

                    const sourcePagesToEmbed = [];
                    for (let i = 1; i < sourceDoc.getPageCount(); i++) {
                        sourcePagesToEmbed.push(sourceDoc.getPage(i));
                    }
                    const embeddedPages = await outputDoc.embedPages(sourcePagesToEmbed);

                    let urgentCount = 0;
                    let labelCount = 0;
                    for (let idx = 0; idx < embeddedPages.length; idx++) {
                        const embeddedPage = embeddedPages[idx];
                        const page = outputDoc.addPage([a4Width, a4Height]);
                        const scale = Math.min(
                            a4Width / embeddedPage.width,
                            a4Height / embeddedPage.height,
                        );
                        const targetWidth = embeddedPage.width * scale;
                        const targetHeight = embeddedPage.height * scale;

                        page.drawPage(embeddedPage, {
                            x: (a4Width - targetWidth) / 2,
                            y: (a4Height - targetHeight) / 2,
                            width: targetWidth,
                            height: targetHeight,
                        });

                        const pageNum = idx + 1;
                        const labelRow = labelByPage.get(pageNum);
                        if (!labelRow) continue;

                        if ((labelRow.URGETNT ?? 0) > 0) {
                            await writeLineBox({
                                pdfpage: page,
                                fontstyle: helveticaFont,
                                fontsize: 24,
                                boxHeight: 25,
                                fontColor: rgb(1, 0, 0),
                                textOpacity: 0.5,
                                text: 'URGENT',
                                align: 'center',
                                boxX: 400,
                                boxY: 225,
                                boxWidth: 115,
                                drawBorder: {
                                    color: rgb(1, 0, 0),
                                    width: 2,
                                    borderOpacity: 0.5,
                                },
                            });
                            urgentCount++;
                        }

                        let text = '';
                        if ((labelRow.JAPAN ?? 0) > 0) text += 'JAPAN ';
                        if ((labelRow.EARTHQ ?? 0) > 0) text += 'MET EARTHQUAKE ';
                        const trimmed = text.trim();
                        if (trimmed) {
                            const opt = {
                                pdfpage: page,
                                fontstyle: helveticaFont,
                                fontsize: 12,
                                boxHeight: 15,
                                fontColor: rgb(1, 0, 0),
                            };
                            await writeLineBox({
                                ...opt,
                                text: trimmed,
                                align: 'right',
                                boxX: 275,
                                boxY: 3,
                                boxWidth: 300,
                            });
                            await writeLineBox({
                                ...opt,
                                text: trimmed,
                                align: 'right',
                                boxX: 275,
                                boxY: 810,
                                boxWidth: 300,
                            });
                            labelCount++;
                        }
                    }

                    await this.writeLog(
                        `[${jobId}] Step 5: Scaled ${embeddedPages.length} pages to A4 & applied overlays (urgent=${urgentCount}, label=${labelCount}) in ${this.formatElapsedTime(renderStart)}`,
                    );

                    // Step 6: Save once to Local SSD
                    const savePdfStart = Date.now();
                    const localOutPath = path.join(localWorkDir, dbdata.filename);
                    const savedBytes = await outputDoc.save({ useObjectStreams: true });
                    await fs.writeFile(localOutPath, savedBytes);
                    await this.writeLog(
                        `[${jobId}] Step 6: Saved PIS PDF (${(savedBytes.length / 1024 / 1024).toFixed(2)} MB) to local SSD in ${this.formatElapsedTime(savePdfStart)}`,
                    );

                    // Optional Ghostscript compress on Local SSD if not pre-compressed & still large
                    let finalLocalPath = localOutPath;
                    if (!wasPreCompressed && savedBytes.length >= this.preCompressMinBytes) {
                        const gsStart = Date.now();
                        finalLocalPath = await this.compressPdfWithGhostscript(
                            localOutPath,
                            localWorkDir,
                        );
                        await this.writeLog(
                            `[${jobId}] Step 6b: Post-compressed PIS PDF on local SSD in ${this.formatElapsedTime(gsStart)}`,
                        );
                    }

                    // Step 7: Atomic copy to NAS as output.pdf (matches itadmin PIS download storedName='output.pdf')
                    const nasStart = Date.now();
                    await fs.mkdir(body.pdfDirectory, { recursive: true });
                    const finalOutputPath = path.join(body.pdfDirectory, 'output.pdf');
                    const tempOutputPath = path.join(
                        body.pdfDirectory,
                        `.tmp-${jobId}-output.pdf`,
                    );
                    await fs.copyFile(finalLocalPath, tempOutputPath);
                    await fs.rename(tempOutputPath, finalOutputPath);
                    await this.writeLog(
                        `[${jobId}] Step 7: Uploaded final PIS PDF to NAS (${finalOutputPath}) in ${this.formatElapsedTime(nasStart)}`,
                    );

                    // Step 8: Mark completed in DB (awaited!)
                    await this.repo.updateFiles({
                        FILES: fileID,
                        FILE_STATUS: 2,
                    });

                    await this.writeLog(
                        `[${jobId}] Total processing time ${this.formatElapsedTime(totalStartTime)}`,
                    );
                    this.pdfJobStatusMap.set(jobId, {
                        ...(this.pdfJobStatusMap.get(jobId) || { jobId }),
                        status: 'completed',
                        message: 'Background processing completed',
                        finishedAt: new Date().toISOString(),
                        totalPages: finalPageCount,
                        fileId: fileID,
                    });
                    return;
                } catch (error) {
                    this.pdfJobStatusMap.set(jobId, {
                        ...(this.pdfJobStatusMap.get(jobId) || { jobId }),
                        status: 'failed',
                        message: 'Background processing failed',
                        finishedAt: new Date().toISOString(),
                        error: error instanceof Error ? error.message : String(error),
                    });
                    await this.markPdfJobFailed(body.fileid);
                    await this.writeLog(
                        `[${jobId}] Background processing failed`,
                        error instanceof Error ? error.message : String(error),
                    );
                    return;
                } finally {
                    await this.flushLogs(body.logFileName).catch(() => undefined);
                    await fs.rm(localWorkDir, { recursive: true, force: true }).catch(() => undefined);
                }
            },
        );
    }

    async saveTagsData(data: filesData) {
        const splitFilesData = data.splitFilesData || [];
        return this.repo.createPrintedFile(
            {
                FILES: data.fileid,
                SCHDDATE: data.bmdate,
                SCHDNUMBER: data.schd_number,
                SCHDCHAR: data.schd_txt,
                SCHDP: data.schdp,
                FILE_ONAME: data.originalfilename,
                FILE_NAME: data.filename,
                FILE_FOLDER: data.folder,
                FILE_TOTALPAGE: data.pageCount,
                FILE_STATUS: 0,
                FILE_PRINTEDPAGE: 0,
                CREATE_DATE: new Date(),
            },
            splitFilesData
                .filter((tag) => tag.fileName.length > 10)
                .map((fileData) => ({
                    PAGE_NUM: fileData.pageNumber,
                    PAGE_MFGNO: fileData.mfgno,
                    PAGE_PACKING: fileData.packno,
                    PAGE_STATUS: '0',
                })),
        );
    }

    async compressPdfWithGhostscript(inputPath: string, outputDir?: string): Promise<string> {
        const command = await resolveGhostscriptCommand();
        const parsedPath = path.parse(inputPath);
        const targetDir = outputDir || parsedPath.dir;
        const uniqueSuffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        const compressedPath = path.join(
            targetDir,
            `${parsedPath.name}.compressed-${uniqueSuffix}${parsedPath.ext}`,
        );

        const parsedTimeout = Number(process.env.IDTAG_GS_TIMEOUT_MS);
        const gsTimeoutMs =
            Number.isFinite(parsedTimeout) && parsedTimeout > 0 ? parsedTimeout : 10 * 60 * 1000;

        await new Promise<void>((resolve, reject) => {
            let settled = false;
            const stderrChunks: Buffer[] = [];
            const child = spawn(command, [
                '-sDEVICE=pdfwrite',
                '-dCompatibilityLevel=1.7',
                '-dNOPAUSE',
                '-dQUIET',
                '-dBATCH',
                `-dPDFSETTINGS=/ebook`,
                `-sOutputFile=${compressedPath}`,
                inputPath,
            ]);

            const timer = setTimeout(async () => {
                if (settled) return;
                settled = true;
                try {
                    child.kill('SIGKILL');
                } catch {
                    // ignore
                }
                const timeoutMsg = `Ghostscript timed out after ${gsTimeoutMs} ms for ${inputPath}`;
                await this.writeLog('[Ghostscript] timeout', timeoutMsg);
                reject(new Error(timeoutMsg));
            }, gsTimeoutMs);

            child.stderr?.on('data', (chunk) => stderrChunks.push(Buffer.from(chunk)));
            child.on('error', (error) => {
                if (settled) return;
                settled = true;
                clearTimeout(timer);
                reject(error);
            });
            child.on('close', (code) => {
                if (settled) return;
                settled = true;
                clearTimeout(timer);
                if (code === 0) {
                    resolve();
                    return;
                }
                reject(
                    new Error(
                        `Ghostscript exited with code ${code}: ${Buffer.concat(stderrChunks).toString().trim()}`,
                    ),
                );
            });
        });

        return compressedPath;
    }

    async downloadFile(id: number) {
        const fileData = await this.repo.findAllFiles({ FILES: id });
        if (!fileData || fileData.length === 0) {
            throw new Error('File not found');
        }

        const pdfContext = await this.setPdfPath({
            schd_number: fileData[0].SCHDNUMBER,
            schd_txt: fileData[0].SCHDCHAR,
            schd_p: fileData[0].SCHDP,
            filename: fileData[0].FILE_ONAME,
        });
        return {
            filePath: pdfContext.pdfDirectory,
            fileName: fileData[0].FILE_ONAME,
        };
    }

    async findAllFiles(dto: SearchPisFilesDto) {
        return this.repo.findAllFiles(dto);
    }

    parseElapsedTimeMs(logContent?: string | null): number | null {
        if (!logContent) return null;
        const regex =
            /Total processing time\s+(?:(\d+)\s*min\s*)?(?:(\d+)\s*sec\s*)?(\d+)\s*ms/gi;
        let lastMatch: RegExpExecArray | null = null;
        let match: RegExpExecArray | null;
        while ((match = regex.exec(logContent)) !== null) {
            lastMatch = match;
        }
        if (!lastMatch) return null;
        const minutes = Number(lastMatch[1] ?? 0);
        const seconds = Number(lastMatch[2] ?? 0);
        const ms = Number(lastMatch[3] ?? 0);
        return minutes * 60000 + seconds * 1000 + ms;
    }

    async getMonthlyStats(month?: string) {
        const now = new Date();
        const normalizedMonth =
            month && /^\d{4}-\d{2}$/.test(month)
                ? month
                : `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
        const [yearStr, monthStr] = normalizedMonth.split('-');
        const year = Number(yearStr);
        const monthIndex = Number(monthStr) - 1;
        const monthStart = new Date(year, monthIndex, 1, 0, 0, 0, 0);
        const monthEndExclusive = new Date(year, monthIndex + 1, 1, 0, 0, 0, 0);

        const files = await this.repo.findFilesByMonth(monthStart, monthEndExclusive);

        const processTimes = new Map<number, number | null>();
        const CONCURRENCY = 10;
        for (let i = 0; i < files.length; i += CONCURRENCY) {
            const batch = files.slice(i, i + CONCURRENCY);
            await Promise.all(
                batch.map(async (f) => {
                    try {
                        const fileBase = String(f.FILE_ONAME ?? '').replace(/\.pdf$/i, '');
                        const logFileName = `PIS/${f.SCHDCHAR}${f.SCHDP}/${fileBase}.log`;
                        const content = await this.fileLogger.readLog({ fileName: logFileName });
                        processTimes.set(f.FILES, this.parseElapsedTimeMs(content));
                    } catch {
                        processTimes.set(f.FILES, null);
                    }
                }),
            );
        }

        let printedFiles = 0;
        let readyFiles = 0;
        let processingFiles = 0;
        let holdFiles = 0;
        let errorFiles = 0;
        let totalPagesGenerated = 0;
        let totalPaperPrinted = 0;
        let totalProcessTimeMs = 0;
        let measuredJobsCount = 0;
        let measuredPagesTotal = 0;
        let minProcessTimeMs: number | null = null;
        let maxProcessTimeMs: number | null = null;

        const dayMap = new Map<
            string,
            {
                date: string;
                totalFiles: number;
                printedFiles: number;
                totalPages: number;
                printedPages: number;
                totalTimeMs: number;
                measuredCount: number;
            }
        >();

        const detailedFiles = files.map((f) => {
            const status = Number(f.FILE_STATUS ?? 0);
            const totalPages = Number(f.FILE_TOTALPAGE ?? 0);
            const printedPages = Number(f.FILE_PRINTEDPAGE ?? 0);
            const processTimeMs = processTimes.get(f.FILES) ?? null;

            if (status === 3) printedFiles++;
            else if (status === 2) readyFiles++;
            else if (status === 0) processingFiles++;
            else if (status === 1) holdFiles++;
            else if (status === 4) errorFiles++;

            totalPagesGenerated += totalPages;
            totalPaperPrinted += printedPages;

            if (processTimeMs != null) {
                totalProcessTimeMs += processTimeMs;
                measuredJobsCount++;
                measuredPagesTotal += totalPages;
                minProcessTimeMs =
                    minProcessTimeMs == null ? processTimeMs : Math.min(minProcessTimeMs, processTimeMs);
                maxProcessTimeMs =
                    maxProcessTimeMs == null ? processTimeMs : Math.max(maxProcessTimeMs, processTimeMs);
            }

            const createDate = f.CREATE_DATE ? new Date(f.CREATE_DATE) : monthStart;
            const dateKey = `${createDate.getFullYear()}-${String(createDate.getMonth() + 1).padStart(2, '0')}-${String(createDate.getDate()).padStart(2, '0')}`;
            const dayEntry = dayMap.get(dateKey) || {
                date: dateKey,
                totalFiles: 0,
                printedFiles: 0,
                totalPages: 0,
                printedPages: 0,
                totalTimeMs: 0,
                measuredCount: 0,
            };
            dayEntry.totalFiles++;
            if (status === 3) dayEntry.printedFiles++;
            dayEntry.totalPages += totalPages;
            dayEntry.printedPages += printedPages;
            if (processTimeMs != null) {
                dayEntry.totalTimeMs += processTimeMs;
                dayEntry.measuredCount++;
            }
            dayMap.set(dateKey, dayEntry);

            return {
                FILES: f.FILES,
                CREATE_DATE: f.CREATE_DATE,
                PRINTED_DATE: f.PRINTED_DATE,
                SCHDNUMBER: f.SCHDNUMBER,
                SCHDCHAR: f.SCHDCHAR,
                SCHDP: f.SCHDP,
                FILE_FOLDER: String(f.FILE_FOLDER ?? 'PIS').trim() || 'PIS',
                FILE_ONAME: f.FILE_ONAME,
                FILE_TOTALPAGE: totalPages,
                FILE_PRINTEDPAGE: printedPages,
                FILE_STATUS: status,
                processTimeMs,
                source: 'PIS',
            };
        });

        const byDay = Array.from(dayMap.values())
            .map((entry) => ({
                date: entry.date,
                totalFiles: entry.totalFiles,
                printedFiles: entry.printedFiles,
                totalPages: entry.totalPages,
                printedPages: entry.printedPages,
                avgProcessTimeMs:
                    entry.measuredCount > 0
                        ? Math.round(entry.totalTimeMs / entry.measuredCount)
                        : null,
            }))
            .sort((a, b) => a.date.localeCompare(b.date));

        const byFolder = files.length
            ? [
                  {
                      folder: 'PIS',
                      totalFiles: files.length,
                      printedFiles,
                      totalPages: totalPagesGenerated,
                      printedPages: totalPaperPrinted,
                      avgProcessTimeMs:
                          measuredJobsCount > 0
                              ? Math.round(totalProcessTimeMs / measuredJobsCount)
                              : null,
                  },
              ]
            : [];

        return {
            month: normalizedMonth,
            summary: {
                totalFiles: files.length,
                printedFiles,
                readyFiles,
                processingFiles,
                holdFiles,
                errorFiles,
                totalPagesGenerated,
                totalPaperPrinted,
                avgProcessTimeMs:
                    measuredJobsCount > 0
                        ? Math.round(totalProcessTimeMs / measuredJobsCount)
                        : null,
                minProcessTimeMs,
                maxProcessTimeMs,
                totalProcessTimeMs,
                measuredJobsCount,
                avgMsPerPage:
                    measuredPagesTotal > 0
                        ? Math.round(totalProcessTimeMs / measuredPagesTotal)
                        : null,
            },
            byFolder,
            byDay,
            files: detailedFiles,
        };
    }

    async updatePrint(filesId: number, status: number) {
        try {
            const file = await this.repo.findAllFiles({ FILES: filesId });
            if (!file || file.length === 0) {
                throw new Error(`File not found for FILES_ID ${filesId}`);
            }
            await this.repo.bulkUpdateAllPages(filesId, {
                PAGE_STATUS: status.toString(),
            });
            return await this.repo.updateFiles({
                FILES: filesId,
                FILE_STATUS: status,
                PRINTED_DATE: status == 3 ? new Date() : null,
                FILE_PRINTEDPAGE: status == 3 ? file[0].FILE_TOTALPAGE : 0,
            });
        } catch (error) {
            throw new Error(`Error updating print file status for FILES_ID ${filesId}`);
        }
    }

    async deletePdf(filesId: number) {
        const fileData = await this.repo.findAllFiles({ FILES: filesId });
        if (!fileData || fileData.length === 0) {
            throw new Error(`File not found for FILES_ID ${filesId}`);
        }
        const pdfContext = await this.setPdfPath({
            schd_number: fileData[0].SCHDNUMBER,
            schd_txt: fileData[0].SCHDCHAR,
            schd_p: fileData[0].SCHDP,
            filename: fileData[0].FILE_ONAME,
        });
        try {
            await fs.rm(pdfContext.pdfDirectory, {
                recursive: true,
                force: true,
            });
            return await this.repo.deleteFiles(filesId);
        } catch (error) {
            throw new Error(`Error deleting PDF directory for FILES_ID ${filesId}`);
        }
    }
}
