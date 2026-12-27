import * as fs from 'fs/promises';
import { createReadStream, createWriteStream } from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as zlib from 'zlib';
import { randomUUID } from 'crypto';
import { pipeline } from 'stream/promises';
import { PDFParse } from 'pdf-parse';

import { Injectable, Inject, forwardRef, OnModuleInit, Logger } from '@nestjs/common';
import { AsyncLocalStorage } from 'async_hooks';
import { PDFDocument } from 'pdf-lib';

import { moveFileFromMulter } from 'src/common/utils/files.utils';
import { FileLoggerService } from 'src/common/services/file-logger/file-logger.service';
import { PrintedQueueService } from './PrintedQueue.service';
import { IdTagRepository } from './idtag.repository';
import { SearchIdtagFilesDto } from './dto/search-idtag-file.dto';
import { PrintedExtractService } from './printedExtract.service';
import { T002kpService } from 'src/as400/rtnlibf/t002kp/t002kp.service';
import { FiltersDto } from 'src/common/dto/filter.dto';
import { ConectionService } from 'src/as400/conection/conection.service';
import { parseUpdateString } from 'src/common/helpers/query.helper';

export interface PdfProcessContext {
    logFileName: string;
    pdfDirectory: string;
    logBuffer?: string[];
    localWorkDir?: string;
}

export interface OrderInfo {
    orderNo: string;
    qty: number;
}

export interface ItemPackingInfo {
    item: string;
    itemPacking: string;
    lineText: string;
}

export interface ProcessListInfo {
    processCode: string;
    lineText: string;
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
    splitFilesData?: {
        fileName: string;
        filePath: string;
        pageNumber: number;
        item: string;
        packing: string;
        process: string;
        drawing: string;
        fileMfgNo?: OrderInfo[] | null;
    }[];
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

interface QueuedPdfJob {
    scheduleKey: string;
    isSubcon: boolean;
    isVpc: boolean;
    run: () => Promise<void>;
}

@Injectable()
export class PrintedService implements OnModuleInit {
    private readonly logger = new Logger(PrintedService.name);
    private readonly pdfContext = new AsyncLocalStorage<PdfProcessContext>();
    public readonly pdfJobStatusMap = new Map<string, PdfJobStatus>();
    private readonly maxParallelPdfJobs = this.resolveMaxParallelPdfJobs(
        process.env.IDTAG_PDF_MAX_CONCURRENT_JOBS,
    );
    private activePdfJobs = 0;
    private readonly activeSubconScheduleCounts = new Map<string, number>();
    private readonly pendingPdfJobs: QueuedPdfJob[] = [];

    constructor(
        @Inject(forwardRef(() => PrintedQueueService))
        private readonly queue: PrintedQueueService,
        private readonly extract: PrintedExtractService,
        private readonly fileLogger: FileLoggerService,
        private readonly repo: IdTagRepository,
        private readonly t02: T002kpService,
        private readonly conn: ConectionService,
    ) {}

    async onModuleInit() {
        try {
            const recovered = await this.repo.markStuckPendingFilesAsError();
            if (recovered > 0) {
                this.logger.warn(
                    `Recovered ${recovered} orphaned ID Tag PDF job(s) stuck in FILE_STATUS=0 -> FILE_STATUS=4`,
                );
            }
        } catch (error) {
            this.logger.warn(
                `Skip orphaned ID Tag PDF recovery on startup: ${error instanceof Error ? error.message : String(error)}`,
            );
        }
    }

    async setPdfPath(data): Promise<PdfProcessContext> {
        const file = data.filename.replace('.pdf', '');
        const pdfDirectory = path.join(
            process.env.IDTAG_FILE_PATH,
            `PRINT/`,
            `${data.schd_txt}${data.schd_p}/`,
            `${data.filedir}/`,
            `${file}/`,
        );
        await fs.mkdir(pdfDirectory, { recursive: true });
        const logFileName = `IDTAG/${data.schd_txt}${data.schd_p}/${data.filedir}/${file}.log`;
        return {
            logFileName,
            pdfDirectory,
        };
    }

    private readonly jobStatusTtlMs = 2 * 60 * 60 * 1000;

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

    runWithPdfContext<T>(context: PdfProcessContext, callback: () => Promise<T>): Promise<T> {
        return this.pdfContext.run(context, callback);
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

    private isSubconJob(folder?: string, filename?: string): boolean {
        return /subcon/i.test(folder || '') || /subcon/i.test(filename || '');
    }

    private isVpcJob(folder?: string, filename?: string): boolean {
        return /vpc/i.test(folder || '') || /vpc/i.test(filename || '');
    }

    private hasPendingOrActiveSubcon(scheduleKey: string): boolean {
        if ((this.activeSubconScheduleCounts.get(scheduleKey) ?? 0) > 0) {
            return true;
        }
        return this.pendingPdfJobs.some((job) => job.isSubcon && job.scheduleKey === scheduleKey);
    }

    private enqueuePdfProcessJob(job: QueuedPdfJob): void {
        if (job.isSubcon) {
            // Prioritize subcon ahead of vpc so vpc can deduplicate against subcon
            const firstVpcIdx = this.pendingPdfJobs.findIndex((item) => item.isVpc);
            if (firstVpcIdx >= 0) {
                this.pendingPdfJobs.splice(firstVpcIdx, 0, job);
            } else {
                this.pendingPdfJobs.push(job);
            }
        } else {
            this.pendingPdfJobs.push(job);
        }
        this.runPendingPdfJobs();
    }

    private runPendingPdfJobs(): void {
        while (this.activePdfJobs < this.maxParallelPdfJobs && this.pendingPdfJobs.length > 0) {
            const nextIndex = this.pendingPdfJobs.findIndex(
                (job) => !(job.isVpc && this.hasPendingOrActiveSubcon(job.scheduleKey)),
            );
            if (nextIndex < 0) {
                return;
            }

            const [nextJob] = this.pendingPdfJobs.splice(nextIndex, 1);
            if (!nextJob) {
                return;
            }

            this.activePdfJobs += 1;
            if (nextJob.isSubcon) {
                this.activeSubconScheduleCounts.set(
                    nextJob.scheduleKey,
                    (this.activeSubconScheduleCounts.get(nextJob.scheduleKey) ?? 0) + 1,
                );
            }

            void nextJob.run().finally(() => {
                this.activePdfJobs -= 1;
                if (nextJob.isSubcon) {
                    const remaining =
                        (this.activeSubconScheduleCounts.get(nextJob.scheduleKey) ?? 1) - 1;
                    if (remaining <= 0) {
                        this.activeSubconScheduleCounts.delete(nextJob.scheduleKey);
                    } else {
                        this.activeSubconScheduleCounts.set(nextJob.scheduleKey, remaining);
                    }
                }
                this.runPendingPdfJobs();
            });
        }
    }

    async processPdfDocument(
        body: {
            schd_number: string;
            schd_txt: string;
            schd_p: string;
            filedir: string;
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

            const localWorkDir = path.join(os.tmpdir(), 'idtag-jobs', `${Date.now()}-${randomUUID()}`);
            const localInputPath = await this.prepareLocalPdfFromMulter(
                file,
                localWorkDir,
                storedPdfName,
            );

            // Defer PDFDocument.load() to background job so HTTP upload returns immediately
            const dbData: filesData = {
                bmdate: new Date(body.bmdate),
                folder: body.filedir,
                originalfilename: originalPdfName,
                filename: storedPdfName,
                pageCount: 0,
                schd_number: body.schd_number,
                schd_txt: body.schd_txt,
                schdp: body.schd_p,
            };
            const tagData = await this.saveTagsData(dbData);

            // Register PDF processing job in memory
            const jobId = `pdf_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
            this.pdfJobStatusMap.set(jobId, {
                jobId,
                data: tagData,
                status: 'queued',
                message: 'PDF job is queued',
                queuedAt: new Date().toISOString(),
            });
            queuedJobs.push({ jobId, data: tagData });

            // Process PDF jobs concurrently with a bounded worker pool (subcon prioritized before vpc per schedule).
            const scheduleKey = `${body.schd_number}|${body.schd_txt}|${body.schd_p}`;
            this.enqueuePdfProcessJob({
                scheduleKey,
                isSubcon: this.isSubconJob(body.filedir, originalPdfName),
                isVpc: this.isVpcJob(body.filedir, originalPdfName),
                run: async () => {
                    try {
                        await this.queue.runPdfProcessJob(
                            {
                                ...dbData,
                                fileid: tagData.FILES,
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
                        if (tagData?.FILES) {
                            await this.repo.updateFiles({
                                FILES: tagData.FILES,
                                FILE_STATUS: 4,
                                PRINTED_DATE: null,
                                FILE_PRINTEDPAGE: 0,
                            });
                        }
                        await this.writeLog(
                            `[${jobId}] Background queue error`,
                            error instanceof Error ? error.message : String(error),
                            pdfContext.logFileName,
                        );
                    }
                },
            });
        }
        return {
            status: 'queued',
            total: queuedJobs.length,
            data: queuedJobs,
        };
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
                FILES_PARENT: data.parentFileId,
            },
            splitFilesData
                .filter((tag) => tag.fileName.length > 10)
                .map((fileData) => ({
                    PAGE_NUM: fileData.pageNumber,
                    PAGE_TAG: fileData.fileName,
                    PAGE_STATUS: '0',
                    PAGE_ITEM: fileData.item,
                    PAGE_ITEMPACKING: fileData.packing,
                    PAGE_PROCESS: fileData.process,
                    PAGE_DRAWING: fileData.drawing,
                })),
            (splitFilesData ?? []).flatMap((fileData) => {
                const fileMfgNos = fileData.fileMfgNo;
                if (!fileMfgNos?.length) {
                    return [];
                }

                return fileMfgNos
                    .filter((fileMfgNo) => fileMfgNo.orderNo !== 'XXXXXXXXX')
                    .map((fileMfgNo) => ({
                        FILE_PAGE: fileData.pageNumber,
                        FILE_TAG: fileData.fileName,
                        FILE_ORDER: fileMfgNo.orderNo,
                        FILE_ORDER_QTY: Number(fileMfgNo.qty ?? 0),
                    }));
            }),
        );
    }

    async getCurrentPdfDirectory() {
        const context = this.pdfContext.getStore();
        if (!context?.pdfDirectory) {
            throw new Error('PDF process context is not initialized');
        }
        return context.pdfDirectory;
    }

    // Other methods for PDF Management
    async findMaster() {
        return this.repo.findAllList();
    }

    async findAllFiles(dto: SearchIdtagFilesDto) {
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

        // Read process time from log files with bounded concurrency
        const processTimes = new Map<number, number | null>();
        const CONCURRENCY = 10;
        for (let i = 0; i < files.length; i += CONCURRENCY) {
            const batch = files.slice(i, i + CONCURRENCY);
            await Promise.all(
                batch.map(async (f) => {
                    try {
                        const fileBase = String(f.FILE_ONAME ?? '').replace(/\.pdf$/i, '');
                        const logFileName = `IDTAG/${f.SCHDCHAR}${f.SCHDP}/${f.FILE_FOLDER}/${fileBase}.log`;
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

        const folderMap = new Map<
            string,
            {
                folder: string;
                totalFiles: number;
                printedFiles: number;
                totalPages: number;
                printedPages: number;
                totalTimeMs: number;
                measuredCount: number;
            }
        >();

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

            const folderKey = String(f.FILE_FOLDER ?? 'UNKNOWN').trim() || 'UNKNOWN';
            const folderEntry = folderMap.get(folderKey) || {
                folder: folderKey,
                totalFiles: 0,
                printedFiles: 0,
                totalPages: 0,
                printedPages: 0,
                totalTimeMs: 0,
                measuredCount: 0,
            };
            folderEntry.totalFiles++;
            if (status === 3) folderEntry.printedFiles++;
            folderEntry.totalPages += totalPages;
            folderEntry.printedPages += printedPages;
            if (processTimeMs != null) {
                folderEntry.totalTimeMs += processTimeMs;
                folderEntry.measuredCount++;
            }
            folderMap.set(folderKey, folderEntry);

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
                FILE_FOLDER: folderKey,
                FILE_ONAME: f.FILE_ONAME,
                FILE_TOTALPAGE: totalPages,
                FILE_PRINTEDPAGE: printedPages,
                FILE_STATUS: status,
                processTimeMs,
            };
        });

        const byFolder = Array.from(folderMap.values())
            .map((entry) => ({
                folder: entry.folder,
                totalFiles: entry.totalFiles,
                printedFiles: entry.printedFiles,
                totalPages: entry.totalPages,
                printedPages: entry.printedPages,
                avgProcessTimeMs:
                    entry.measuredCount > 0
                        ? Math.round(entry.totalTimeMs / entry.measuredCount)
                        : null,
            }))
            .sort((a, b) => b.printedPages - a.printedPages || b.totalPages - a.totalPages);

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

    async downloadFile(id: number) {
        const fileData = await this.repo.findAllFiles({ FILES: id });
        if (!fileData || fileData.length === 0) {
            throw new Error('File not found');
        }

        const pdfContext = await this.setPdfPath({
            schd_number: fileData[0].SCHDNUMBER,
            schd_txt: fileData[0].SCHDCHAR,
            schd_p: fileData[0].SCHDP,
            filedir: fileData[0].FILE_FOLDER,
            filename:
                fileData[0].FILES_PARENT != null ? fileData[0].FILE_NAME : fileData[0].FILE_ONAME,
        });
        return {
            filePath: pdfContext.pdfDirectory,
            fileName: fileData[0].FILE_ONAME,
        };
    }

    async findFilesLog(id: number) {
        const fileData = await this.repo.findAllFiles({ FILES: id });
        if (!fileData || fileData.length === 0) {
            throw new Error('File not found');
        }
        const pdfContext = await this.setPdfPath({
            schd_number: fileData[0].SCHDNUMBER,
            schd_txt: fileData[0].SCHDCHAR,
            schd_p: fileData[0].SCHDP,
            filedir: fileData[0].FILE_FOLDER,
            filename: fileData[0].FILE_ONAME,
        });
        try {
            return await this.fileLogger.readLog({
                fileName: pdfContext.logFileName,
            });
        } catch {
            throw new Error('Log file not found');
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
            filedir: fileData[0].FILE_FOLDER,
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

    async updatePrintFileStatus(filesId: number, status: number) {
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

    async readPdfDocument(
        body: {
            schd_number: string;
            schd_txt: string;
            schd_p: string;
            filedir: string;
            bmdate: string;
        },
        files: Express.Multer.File[],
    ) {
        for (const file of files) {
            const pdfContext = await this.setPdfPath({
                ...body,
                filename: file.originalname,
            });
            const moved = await moveFileFromMulter({
                file,
                destination: pdfContext.pdfDirectory,
            });

            const pdfBytes = await fs.readFile(moved.path);
            const pdfDoc = await PDFDocument.load(pdfBytes);
            const pageCount = pdfDoc.getPageCount();

            // for (let i = 1; i < pageCount - 1; i++) {
            for (let i = 1; i < 50; i++) {
                const singlePageDoc = await PDFDocument.create();
                const [copiedPage] = await singlePageDoc.copyPages(pdfDoc, [i]);
                singlePageDoc.addPage(copiedPage);
                const singlePageBytes = await singlePageDoc.save();
                const parser = new PDFParse({
                    data: Buffer.from(singlePageBytes),
                });
                let parsedData;
                try {
                    parsedData = await parser.getText();
                    const textContent = parsedData.text;
                    const tagData = textContent.split('\n');
                    // console.log(tagData);
                    const tagNo = tagData[0].substring(0, 12).replace(/\s/g, '');
                    const mfgno = this.extract.extractOrderEntries(textContent);
                    const itemno = this.extract.extractItemPackingEntries(textContent);
                    const process = this.extract.extractProcessListEntries(textContent);
                    const dwgno = this.extract.extractDrawingEntries(textContent);
                    console.log({ i, process });

                    // if (itemno.item == '') {
                    //     console.log({ i, itemno });
                    // }

                    // console.log({
                    //     tagNo,
                    //     mfgno,
                    //      itemno[0].item,
                    //     process,
                    //     dwgno,
                    // });
                } finally {
                    await parser.destroy();
                }
            }
            // await this.merge.splitFiles(
            //     pdfDoc,
            //     outputDirectory,
            //     pageCount,
            //     splitFilesData,
            // );
        }
    }

    async updatePr() {
        const data = await this.repo.getPr();
        const results = [];

        for (const item of data) {
            const values = new FiltersDto();
            const detail = new FiltersDto();
            values.filters = [{ field: 'T02DUE', op: 'eq', value: item.CHANGEDATE }];
            detail.filters = [
                { field: 'T02PR', op: 'eq', value: item.T02PR },
                { field: 'T02LIN', op: 'eq', value: item.T02LIN },
            ];
            const query = await parseUpdateString(values, detail, 'RTNLIBF.T002KP');
            const result = await this.conn.runQuery(query);
            results.push(result);
        }

        return results;
    }
}
