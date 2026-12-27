import * as ExcelJS from 'exceljs';
import Redis from 'ioredis';
import { BadRequestException, Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { REDIS } from 'src/common/redis/redis.provider';
import { MailService } from 'src/common/services/mail/mail.service';
import { IdtagFiles } from 'src/common/Entities/workload/table/idtag-files.entity';
import { IdtagPages } from 'src/common/Entities/workload/table/idtag-pages.entity';
import { IdtagLabel } from 'src/common/Entities/workload/views/idtag-label.entity';
import { IdTagRepository } from './idtag.repository';
import { DailyIdtagReportDto } from './dto/daily-idtag-report.dto';

export interface IdtagDailyUrgentOrderItem {
    fileId: number;
    fileName: string;
    folder: string;
    schedule: string;
    pageNum: number;
    tagNo: string;
    item: string;
    packingNo: string;
}

export interface IdtagDailyUrgentByFile {
    fileId: number;
    fileName: string;
    folder: string;
    schedule: string;
    printedPages: number;
    urgentCount: number;
    pageNumbers: number[];
    pageNumbersText: string;
    items: Array<{
        pageNum: number;
        tagNo: string;
        item: string;
        packingNo: string;
    }>;
}

export interface IdtagDailyPrintedFileSummary {
    fileId: number;
    fileName: string;
    folder: string;
    schedule: string;
    schdNumber: string;
    printedPages: number;
    totalPages: number;
    printedAt: string | null;
    printedTime: string;
    urgentCount: number;
    urgentPagesText: string;
}

export interface IdtagDailyPrintedPageDetail {
    fileId: number;
    fileName: string;
    folder: string;
    schedule: string;
    printedTime: string;
    pageNum: number;
    tagNo: string;
    item: string;
    packingNo: string;
    process: string;
    drawing: string;
    isUrgent: boolean;
}

export interface IdtagDailyReportData {
    date: string;
    summary: {
        printedFilesCount: number;
        totalPrintedPages: number;
        urgentFilesCount: number;
        totalUrgentPages: number;
    };
    files: IdtagDailyPrintedFileSummary[];
    urgentByFile: IdtagDailyUrgentByFile[];
    urgentOrders: IdtagDailyUrgentOrderItem[];
}

export type IdtagDailyReportSkipReason = 'already_sent' | 'no_data' | 'in_progress';

export interface IdtagDailyReportResult extends Partial<IdtagDailyReportData> {
    status: boolean;
    emailSent: boolean;
    dryRun: boolean;
    skipped: boolean;
    skippedReason?: IdtagDailyReportSkipReason;
    alreadySent?: boolean;
    sentAt?: string;
    date: string;
    message: string;
    attachmentFileName?: string | null;
    recipients?: {
        to: string[];
        cc?: string[];
        bcc?: string[];
    };
}

@Injectable()
export class IdtagDailyReportService {
    private readonly logger = new Logger(IdtagDailyReportService.name);
    private readonly sentKeyPrefix = 'idtag:daily-report:sent:';
    private readonly lockKeyPrefix = 'idtag:daily-report:lock:';
    private readonly sentTtlSeconds = 7 * 24 * 60 * 60; // 7 days
    private readonly lockTtlSeconds = 120; // 2 minutes
    private readonly memorySentCache = new Map<string, string>();
    private readonly memoryLocks = new Set<string>();

    constructor(
        private readonly repo: IdTagRepository,
        private readonly mailService: MailService,
        @Optional() @Inject(REDIS) private readonly redis?: Redis,
    ) {}

    private resolveDateWindow(dateInput?: string): {
        reportDate: string;
        dayStart: Date;
        dayEndExclusive: Date;
    } {
        if (dateInput !== undefined && dateInput !== null && String(dateInput).trim() !== '') {
            const trimmed = String(dateInput).trim();
            if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
                throw new BadRequestException('Invalid date format. Expected YYYY-MM-DD.');
            }
            const [yearStr, monthStr, dayStr] = trimmed.split('-');
            const year = Number(yearStr);
            const month = Number(monthStr);
            const day = Number(dayStr);
            const dayStart = new Date(year, month - 1, day, 0, 0, 0, 0);
            if (
                dayStart.getFullYear() !== year ||
                dayStart.getMonth() !== month - 1 ||
                dayStart.getDate() !== day
            ) {
                throw new BadRequestException(`Invalid calendar date: ${trimmed}`);
            }
            const dayEndExclusive = new Date(year, month - 1, day + 1, 0, 0, 0, 0);
            return { reportDate: trimmed, dayStart, dayEndExclusive };
        }

        const now = new Date();
        const year = now.getFullYear();
        const month = now.getMonth() + 1;
        const day = now.getDate();
        const reportDate = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const dayStart = new Date(year, month - 1, day, 0, 0, 0, 0);
        const dayEndExclusive = new Date(year, month - 1, day + 1, 0, 0, 0, 0);
        return { reportDate, dayStart, dayEndExclusive };
    }

    private normalizeEmailList(input?: string | string[]): string[] {
        if (!input) {
            return [];
        }
        const items = Array.isArray(input) ? input : [input];
        const emails: string[] = [];
        for (const item of items) {
            if (typeof item !== 'string') continue;
            for (const part of item.split(/[,;]/)) {
                const cleaned = part.trim();
                if (cleaned && !emails.includes(cleaned)) {
                    emails.push(cleaned);
                }
            }
        }
        return emails;
    }

    private formatSchedule(file: Pick<IdtagFiles, 'SCHDCHAR' | 'SCHDP' | 'SCHDNUMBER'>): string {
        const combined = `${file.SCHDCHAR ?? ''}${file.SCHDP ?? ''}`.trim();
        return combined || String(file.SCHDNUMBER ?? '').trim() || '-';
    }

    private formatFolder(folder?: string | null): string {
        return String(folder ?? '').trim() || '-';
    }

    private formatTime(date?: Date | string | null): string {
        if (!date) return '-';
        const d = date instanceof Date ? date : new Date(date);
        if (Number.isNaN(d.getTime())) return '-';
        return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    }

    private formatGeneratedAt(now: Date): string {
        const y = now.getFullYear();
        const m = String(now.getMonth() + 1).padStart(2, '0');
        const d = String(now.getDate()).padStart(2, '0');
        const hh = String(now.getHours()).padStart(2, '0');
        const mm = String(now.getMinutes()).padStart(2, '0');
        return `${y}-${m}-${d} ${hh}:${mm}`;
    }

    private deduplicateUrgentRows(rows: IdtagLabel[]): IdtagLabel[] {
        const seen = new Set<string>();
        const unique: IdtagLabel[] = [];
        for (const row of rows) {
            const key = `${Number(row.FILES_ID)}:${Number(row.PAGE_NUM)}`;
            if (seen.has(key)) continue;
            seen.add(key);
            unique.push(row);
        }
        return unique;
    }

    private deduplicatePageRows(rows: IdtagPages[]): IdtagPages[] {
        const seen = new Set<string>();
        const unique: IdtagPages[] = [];
        for (const row of rows) {
            const key = `${Number(row.FILES_ID)}:${Number(row.PAGE_NUM)}`;
            if (seen.has(key)) continue;
            seen.add(key);
            unique.push(row);
        }
        return unique;
    }

    async buildDailyReportWithPages(dateInput?: string): Promise<{
        report: IdtagDailyReportData;
        allPages: IdtagDailyPrintedPageDetail[];
    }> {
        const { reportDate, dayStart, dayEndExclusive } = this.resolveDateWindow(dateInput);

        const printedFiles = await this.repo.findPrintedFilesByDateRange(dayStart, dayEndExclusive);
        const fileMap = new Map<number, IdtagFiles>();
        const fileIds: number[] = [];
        for (const file of printedFiles) {
            const id = Number(file.FILES);
            fileMap.set(id, file);
            fileIds.push(id);
        }

        const [rawUrgentRows, rawPageRows] = await Promise.all([
            this.repo.findUrgentLabelsByFileIds(fileIds),
            this.repo.findPagesByFileIds(fileIds),
        ]);

        const pageRows = this.deduplicatePageRows(rawPageRows).sort((a, b) => {
            const fileDiff = Number(a.FILES_ID) - Number(b.FILES_ID);
            if (fileDiff !== 0) return fileDiff;
            return Number(a.PAGE_NUM) - Number(b.PAGE_NUM);
        });

        const pageByKey = new Map<string, IdtagPages>();
        for (const p of pageRows) {
            pageByKey.set(`${Number(p.FILES_ID)}:${Number(p.PAGE_NUM)}`, p);
        }

        const urgentRows = this.deduplicateUrgentRows(rawUrgentRows).sort((a, b) => {
            const fileDiff = Number(a.FILES_ID) - Number(b.FILES_ID);
            if (fileDiff !== 0) return fileDiff;
            return Number(a.PAGE_NUM) - Number(b.PAGE_NUM);
        });

        const urgentKeySet = new Set<string>();
        const urgentMapByFile = new Map<number, IdtagDailyUrgentOrderItem[]>();
        const urgentOrders: IdtagDailyUrgentOrderItem[] = [];

        for (const row of urgentRows) {
            const fileId = Number(row.FILES_ID);
            const pageNum = Number(row.PAGE_NUM);
            const key = `${fileId}:${pageNum}`;
            urgentKeySet.add(key);

            const file = fileMap.get(fileId);
            const pageInfo = pageByKey.get(key);
            const item: IdtagDailyUrgentOrderItem = {
                fileId,
                fileName: file?.FILE_ONAME || row.FILE_ONAME || `FILE_${fileId}`,
                folder: this.formatFolder(file?.FILE_FOLDER ?? row.FILE_FOLDER),
                schedule: file ? this.formatSchedule(file) : this.formatSchedule(row),
                pageNum,
                tagNo: String(row.PAGE_TAG ?? pageInfo?.PAGE_TAG ?? '').trim() || '-',
                item: String(pageInfo?.PAGE_ITEM ?? '').trim() || '-',
                packingNo: String(pageInfo?.PAGE_ITEMPACKING ?? '').trim() || '-',
            };
            urgentOrders.push(item);
            const list = urgentMapByFile.get(fileId) ?? [];
            list.push(item);
            urgentMapByFile.set(fileId, list);
        }

        let totalPrintedPages = 0;
        const files: IdtagDailyPrintedFileSummary[] = printedFiles.map((file) => {
            const fileId = Number(file.FILES);
            const printedPages = Number(file.FILE_PRINTEDPAGE ?? file.FILE_TOTALPAGE ?? 0);
            const totalPages = Number(file.FILE_TOTALPAGE ?? 0);
            totalPrintedPages += printedPages;

            const fileUrgents = urgentMapByFile.get(fileId) ?? [];
            const pageNumbers = fileUrgents.map((u) => u.pageNum);

            return {
                fileId,
                fileName: file.FILE_ONAME || file.FILE_NAME || `FILE_${fileId}`,
                folder: this.formatFolder(file.FILE_FOLDER),
                schedule: this.formatSchedule(file),
                schdNumber: String(file.SCHDNUMBER ?? '').trim() || '-',
                printedPages,
                totalPages,
                printedAt: file.PRINTED_DATE ? new Date(file.PRINTED_DATE).toISOString() : null,
                printedTime: this.formatTime(file.PRINTED_DATE),
                urgentCount: fileUrgents.length,
                urgentPagesText: pageNumbers.length ? pageNumbers.join(', ') : '-',
            };
        });

        const urgentByFile: IdtagDailyUrgentByFile[] = files
            .filter((f) => f.urgentCount > 0)
            .map((f) => {
                const items = (urgentMapByFile.get(f.fileId) ?? []).map((u) => ({
                    pageNum: u.pageNum,
                    tagNo: u.tagNo,
                    item: u.item,
                    packingNo: u.packingNo,
                }));
                const pageNumbers = items.map((i) => i.pageNum);
                return {
                    fileId: f.fileId,
                    fileName: f.fileName,
                    folder: f.folder,
                    schedule: f.schedule,
                    printedPages: f.printedPages,
                    urgentCount: items.length,
                    pageNumbers,
                    pageNumbersText: pageNumbers.join(', '),
                    items,
                };
            });

        const allPages: IdtagDailyPrintedPageDetail[] = pageRows.map((row) => {
            const fileId = Number(row.FILES_ID);
            const pageNum = Number(row.PAGE_NUM);
            const file = fileMap.get(fileId);
            return {
                fileId,
                fileName: file?.FILE_ONAME || file?.FILE_NAME || `FILE_${fileId}`,
                folder: this.formatFolder(file?.FILE_FOLDER),
                schedule: file ? this.formatSchedule(file) : '-',
                printedTime: this.formatTime(file?.PRINTED_DATE),
                pageNum,
                tagNo: String(row.PAGE_TAG ?? '').trim() || '-',
                item: String(row.PAGE_ITEM ?? '').trim() || '-',
                packingNo: String(row.PAGE_ITEMPACKING ?? '').trim() || '-',
                process: String(row.PAGE_PROCESS ?? '').trim() || '-',
                drawing: String(row.PAGE_DRAWING ?? '').trim() || '-',
                isUrgent: urgentKeySet.has(`${fileId}:${pageNum}`),
            };
        });

        return {
            report: {
                date: reportDate,
                summary: {
                    printedFilesCount: files.length,
                    totalPrintedPages,
                    urgentFilesCount: urgentByFile.length,
                    totalUrgentPages: urgentOrders.length,
                },
                files,
                urgentByFile,
                urgentOrders,
            },
            allPages,
        };
    }

    async buildDailyReport(dateInput?: string): Promise<IdtagDailyReportData> {
        const { report } = await this.buildDailyReportWithPages(dateInput);
        return report;
    }

    private applyBorder(cell: ExcelJS.Cell) {
        cell.border = {
            top: { style: 'thin', color: { argb: 'FFD1D5DB' } },
            left: { style: 'thin', color: { argb: 'FFD1D5DB' } },
            bottom: { style: 'thin', color: { argb: 'FFD1D5DB' } },
            right: { style: 'thin', color: { argb: 'FFD1D5DB' } },
        };
    }

    async buildExcelBuffer(
        report: IdtagDailyReportData,
        allPages: IdtagDailyPrintedPageDetail[],
        generatedAt: string,
    ): Promise<Buffer> {
        const workbook = new ExcelJS.Workbook();
        workbook.creator = 'AMEC ID Tag Print System';
        workbook.created = new Date();

        // ============================================================
        // Sheet 1: Summary (KPI + Printed Files)
        // ============================================================
        const summarySheet = workbook.addWorksheet('Summary');
        summarySheet.columns = [
            { width: 8 },
            { width: 12 },
            { width: 32 },
            { width: 16 },
            { width: 16 },
            { width: 14 },
            { width: 14 },
            { width: 18 },
            { width: 16 },
            { width: 16 },
            { width: 26 },
        ];

        summarySheet.mergeCells('A1:K1');
        const titleCell = summarySheet.getCell('A1');
        titleCell.value = `รายงานสรุปการปริ้น ID Tag ประจำวันที่ ${report.date}`;
        titleCell.font = { name: 'Arial', size: 15, bold: true, color: { argb: 'FFFFFFFF' } };
        titleCell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FF1F2937' },
        };
        titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
        summarySheet.getRow(1).height = 30;

        summarySheet.mergeCells('A2:K2');
        const subCell = summarySheet.getCell('A2');
        subCell.value = `Generated At: ${generatedAt} | Status: Printed (FILE_STATUS = 3)`;
        subCell.font = { name: 'Arial', size: 10, italic: true, color: { argb: 'FF4B5563' } };
        summarySheet.getRow(2).height = 20;

        const kpiRows: Array<[string, number, string]> = [
            ['จำนวนไฟล์ที่ปริ้นวันนี้ (Files)', report.summary.printedFilesCount, 'ไฟล์'],
            ['จำนวนใบที่ปริ้นวันนี้ (Printed Pages)', report.summary.totalPrintedPages, 'ใบ'],
            ['จำนวนไฟล์ที่มี Urgent Order', report.summary.urgentFilesCount, 'ไฟล์'],
            ['จำนวนหน้า Urgent Order ทั้งหมด', report.summary.totalUrgentPages, 'หน้า'],
        ];

        kpiRows.forEach(([label, value, unit], idx) => {
            const rowNum = 4 + idx;
            summarySheet.mergeCells(`A${rowNum}:C${rowNum}`);
            const row = summarySheet.getRow(rowNum);
            row.height = 22;
            row.getCell(1).value = label;
            row.getCell(1).font = { name: 'Arial', size: 11, bold: true };
            row.getCell(1).fill = {
                type: 'pattern',
                pattern: 'solid',
                fgColor: { argb: 'FFF3F4F6' },
            };
            row.getCell(4).value = value;
            row.getCell(4).numFmt = '#,##0';
            row.getCell(4).font = {
                name: 'Arial',
                size: 11,
                bold: true,
                color: { argb: idx >= 2 && value > 0 ? 'FFC40001' : 'FF111827' },
            };
            row.getCell(4).alignment = { horizontal: 'right', vertical: 'middle' };
            row.getCell(5).value = unit;
            row.getCell(5).font = { name: 'Arial', size: 10, color: { argb: 'FF4B5563' } };
            for (let c = 1; c <= 5; c++) {
                this.applyBorder(row.getCell(c));
            }
        });

        const fileHeaderRowNum = 9;
        const fileHeaders = [
            '#',
            'File ID',
            'File Name',
            'Folder',
            'Schedule',
            'Schd No.',
            'Printed Time',
            'Printed Pages (ใบ)',
            'Total Pages',
            'Urgent Count',
            'Urgent Pages (หน้าที่)',
        ];
        const fileHeaderRow = summarySheet.getRow(fileHeaderRowNum);
        fileHeaderRow.height = 24;
        fileHeaders.forEach((header, idx) => {
            const cell = fileHeaderRow.getCell(idx + 1);
            cell.value = header;
            cell.font = { name: 'Arial', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
            cell.fill = {
                type: 'pattern',
                pattern: 'solid',
                fgColor: { argb: 'FF1F2937' },
            };
            cell.alignment = {
                vertical: 'middle',
                horizontal: idx === 2 || idx === 10 ? 'left' : 'center',
            };
            this.applyBorder(cell);
        });

        report.files.forEach((f, idx) => {
            const row = summarySheet.getRow(fileHeaderRowNum + 1 + idx);
            row.height = 20;
            row.values = [
                idx + 1,
                f.fileId,
                f.fileName,
                f.folder,
                f.schedule,
                f.schdNumber,
                f.printedTime,
                f.printedPages,
                f.totalPages,
                f.urgentCount,
                f.urgentPagesText,
            ];
            for (let c = 1; c <= 11; c++) {
                const cell = row.getCell(c);
                cell.font = {
                    name: 'Arial',
                    size: 10,
                    bold: c === 8 || (f.urgentCount > 0 && (c === 10 || c === 11)),
                    color: {
                        argb: f.urgentCount > 0 && (c === 10 || c === 11) ? 'FFC40001' : 'FF111827',
                    },
                };
                if (c === 1 || c === 2 || c === 4 || c === 5 || c === 6 || c === 7) {
                    cell.alignment = { horizontal: 'center', vertical: 'middle' };
                } else if (c === 8 || c === 9 || c === 10) {
                    cell.alignment = { horizontal: 'right', vertical: 'middle' };
                    cell.numFmt = '#,##0';
                } else {
                    cell.alignment = { horizontal: 'left', vertical: 'middle' };
                }
                this.applyBorder(cell);
            }
        });

        const totalRowNum = fileHeaderRowNum + 1 + report.files.length;
        const totalRow = summarySheet.getRow(totalRowNum);
        totalRow.height = 22;
        summarySheet.mergeCells(`A${totalRowNum}:G${totalRowNum}`);
        totalRow.getCell(1).value = 'TOTAL';
        totalRow.getCell(1).alignment = { horizontal: 'right', vertical: 'middle' };
        totalRow.getCell(8).value = report.summary.totalPrintedPages;
        totalRow.getCell(9).value = report.files.reduce((sum, f) => sum + f.totalPages, 0);
        totalRow.getCell(10).value = report.summary.totalUrgentPages;
        totalRow.getCell(11).value = '';
        for (let c = 1; c <= 11; c++) {
            const cell = totalRow.getCell(c);
            cell.font = {
                name: 'Arial',
                size: 11,
                bold: true,
                color: {
                    argb: c === 10 && report.summary.totalUrgentPages > 0 ? 'FFC40001' : 'FF111827',
                },
            };
            cell.fill = {
                type: 'pattern',
                pattern: 'solid',
                fgColor: { argb: 'FFE5E7EB' },
            };
            if (c === 8 || c === 9 || c === 10) {
                cell.alignment = { horizontal: 'right', vertical: 'middle' };
                cell.numFmt = '#,##0';
            }
            this.applyBorder(cell);
        }

        // ============================================================
        // Sheet 2: Urgent Orders
        // ============================================================
        const urgentSheet = workbook.addWorksheet('Urgent Orders');
        urgentSheet.columns = [
            { header: '#', key: 'no', width: 8 },
            { header: 'File ID', key: 'fileId', width: 12 },
            { header: 'File Name', key: 'fileName', width: 32 },
            { header: 'Folder', key: 'folder', width: 14 },
            { header: 'Schedule', key: 'schedule', width: 16 },
            { header: 'Page No. (หน้าที่)', key: 'pageNum', width: 18 },
            { header: 'Tag No.', key: 'tagNo', width: 20 },
            { header: 'Item', key: 'item', width: 18 },
            { header: 'Packing No.', key: 'packingNo', width: 16 },
        ];

        const urgentHeaderRow = urgentSheet.getRow(1);
        urgentHeaderRow.height = 24;
        urgentHeaderRow.eachCell((cell, colNum) => {
            cell.font = { name: 'Arial', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
            cell.fill = {
                type: 'pattern',
                pattern: 'solid',
                fgColor: { argb: 'FFC40001' },
            };
            cell.alignment = {
                vertical: 'middle',
                horizontal: colNum === 3 ? 'left' : 'center',
            };
            this.applyBorder(cell);
        });

        report.urgentOrders.forEach((u, idx) => {
            const row = urgentSheet.addRow({
                no: idx + 1,
                fileId: u.fileId,
                fileName: u.fileName,
                folder: u.folder,
                schedule: u.schedule,
                pageNum: u.pageNum,
                tagNo: u.tagNo,
                item: u.item,
                packingNo: u.packingNo,
            });
            row.height = 20;
            row.eachCell((cell, colNum) => {
                cell.font = {
                    name: 'Arial',
                    size: 10,
                    bold: colNum === 3 || colNum === 6,
                    color: { argb: colNum === 6 ? 'FFC40001' : 'FF111827' },
                };
                cell.alignment = {
                    vertical: 'middle',
                    horizontal: colNum === 3 ? 'left' : 'center',
                };
                this.applyBorder(cell);
            });
        });

        // ============================================================
        // Sheet 3: All Printed Pages
        // ============================================================
        const pagesSheet = workbook.addWorksheet('All Printed Pages');
        pagesSheet.columns = [
            { header: '#', key: 'no', width: 8 },
            { header: 'File ID', key: 'fileId', width: 12 },
            { header: 'File Name', key: 'fileName', width: 32 },
            { header: 'Folder', key: 'folder', width: 14 },
            { header: 'Schedule', key: 'schedule', width: 16 },
            { header: 'Printed Time', key: 'printedTime', width: 14 },
            { header: 'Page No. (หน้าที่)', key: 'pageNum', width: 18 },
            { header: 'Tag No.', key: 'tagNo', width: 20 },
            { header: 'Item', key: 'item', width: 18 },
            { header: 'Packing No.', key: 'packingNo', width: 16 },
            { header: 'Process', key: 'process', width: 16 },
            { header: 'Drawing', key: 'drawing', width: 20 },
            { header: 'Urgent', key: 'urgent', width: 12 },
        ];

        const pagesHeaderRow = pagesSheet.getRow(1);
        pagesHeaderRow.height = 24;
        pagesHeaderRow.eachCell((cell, colNum) => {
            cell.font = { name: 'Arial', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
            cell.fill = {
                type: 'pattern',
                pattern: 'solid',
                fgColor: { argb: 'FF1F2937' },
            };
            cell.alignment = {
                vertical: 'middle',
                horizontal: colNum === 3 ? 'left' : 'center',
            };
            this.applyBorder(cell);
        });

        allPages.forEach((p, idx) => {
            const row = pagesSheet.addRow({
                no: idx + 1,
                fileId: p.fileId,
                fileName: p.fileName,
                folder: p.folder,
                schedule: p.schedule,
                printedTime: p.printedTime,
                pageNum: p.pageNum,
                tagNo: p.tagNo,
                item: p.item,
                packingNo: p.packingNo,
                process: p.process,
                drawing: p.drawing,
                urgent: p.isUrgent ? 'URGENT' : '',
            });
            row.height = 20;
            row.eachCell((cell, colNum) => {
                cell.font = {
                    name: 'Arial',
                    size: 10,
                    bold: p.isUrgent && (colNum === 7 || colNum === 13),
                    color: {
                        argb: p.isUrgent && (colNum === 7 || colNum === 13) ? 'FFC40001' : 'FF111827',
                    },
                };
                if (p.isUrgent) {
                    cell.fill = {
                        type: 'pattern',
                        pattern: 'solid',
                        fgColor: { argb: 'FFFEE2E2' },
                    };
                }
                cell.alignment = {
                    vertical: 'middle',
                    horizontal: colNum === 3 ? 'left' : 'center',
                };
                this.applyBorder(cell);
            });
        });

        const arrayBuffer = await workbook.xlsx.writeBuffer();
        return Buffer.from(arrayBuffer);
    }

    private async getSentRecord(reportDate: string): Promise<{ sentAt?: string } | null> {
        const key = `${this.sentKeyPrefix}${reportDate}`;
        if (this.redis) {
            try {
                const raw = await this.redis.get(key);
                if (raw) {
                    try {
                        return JSON.parse(raw);
                    } catch {
                        return { sentAt: raw };
                    }
                }
                return null;
            } catch (error) {
                this.logger.warn(
                    `Redis GET failed for ${key}, falling back to memory cache: ${error instanceof Error ? error.message : String(error)}`,
                );
            }
        }
        const memRaw = this.memorySentCache.get(reportDate);
        if (!memRaw) return null;
        try {
            return JSON.parse(memRaw);
        } catch {
            return { sentAt: memRaw };
        }
    }

    private async markSent(
        reportDate: string,
        meta: {
            sentAt: string;
            printedFilesCount: number;
            totalPrintedPages: number;
            totalUrgentPages: number;
        },
    ): Promise<void> {
        const key = `${this.sentKeyPrefix}${reportDate}`;
        const payload = JSON.stringify(meta);
        this.memorySentCache.set(reportDate, payload);
        if (this.redis) {
            try {
                await this.redis.set(key, payload, 'EX', this.sentTtlSeconds);
            } catch (error) {
                this.logger.warn(
                    `Redis SET failed for ${key}, kept in memory cache: ${error instanceof Error ? error.message : String(error)}`,
                );
            }
        }
    }

    private async acquireLock(reportDate: string): Promise<boolean> {
        const key = `${this.lockKeyPrefix}${reportDate}`;
        if (this.redis) {
            try {
                const res = await this.redis.set(
                    key,
                    new Date().toISOString(),
                    'EX',
                    this.lockTtlSeconds,
                    'NX',
                );
                return res === 'OK';
            } catch (error) {
                this.logger.warn(
                    `Redis lock failed for ${key}, falling back to memory lock: ${error instanceof Error ? error.message : String(error)}`,
                );
            }
        }
        if (this.memoryLocks.has(reportDate)) {
            return false;
        }
        this.memoryLocks.add(reportDate);
        return true;
    }

    private async releaseLock(reportDate: string): Promise<void> {
        const key = `${this.lockKeyPrefix}${reportDate}`;
        this.memoryLocks.delete(reportDate);
        if (this.redis) {
            try {
                await this.redis.del(key);
            } catch (error) {
                this.logger.warn(
                    `Redis unlock failed for ${key}: ${error instanceof Error ? error.message : String(error)}`,
                );
            }
        }
    }

    async sendDailyReport(dto: DailyIdtagReportDto = {}): Promise<IdtagDailyReportResult> {
        const { reportDate } = this.resolveDateWindow(dto.date);
        const dryRun = Boolean(dto.dryRun);
        const force = Boolean(dto.force);
        const sendWhenEmpty = Boolean(dto.sendWhenEmpty);
        const includeExcel = dto.includeExcel !== false;

        const to = this.normalizeEmailList(
            dto.to ?? process.env.IDTAG_DAILY_REPORT_TO ?? process.env.MAIL_ADMIN,
        );
        const cc = this.normalizeEmailList(dto.cc ?? process.env.IDTAG_DAILY_REPORT_CC);
        const bcc = this.normalizeEmailList(dto.bcc ?? process.env.IDTAG_DAILY_REPORT_BCC);
        const recipients = {
            to,
            ...(cc.length ? { cc } : {}),
            ...(bcc.length ? { bcc } : {}),
        };

        if (dryRun) {
            const [{ report }, sentRecord] = await Promise.all([
                this.buildDailyReportWithPages(reportDate),
                this.getSentRecord(reportDate),
            ]);
            const attachmentFileName = includeExcel
                ? `IDTAG_Daily_Print_Report_${report.date}.xlsx`
                : null;
            return {
                status: true,
                emailSent: false,
                dryRun: true,
                skipped: false,
                alreadySent: Boolean(sentRecord),
                sentAt: sentRecord?.sentAt,
                message: 'Dry run completed without sending email',
                attachmentFileName,
                recipients,
                ...report,
            };
        }

        if (!force) {
            const sentRecord = await this.getSentRecord(reportDate);
            if (sentRecord) {
                this.logger.log(
                    `Skipping daily ID Tag print report for ${reportDate} — already sent at ${sentRecord.sentAt ?? 'earlier today'}`,
                );
                return {
                    status: true,
                    emailSent: false,
                    dryRun: false,
                    skipped: true,
                    skippedReason: 'already_sent',
                    alreadySent: true,
                    sentAt: sentRecord.sentAt,
                    date: reportDate,
                    message: `Daily ID Tag print report already sent for ${reportDate}; skipped`,
                    attachmentFileName: null,
                    recipients,
                };
            }
        }

        const lockAcquired = await this.acquireLock(reportDate);
        if (!lockAcquired) {
            this.logger.log(
                `Skipping daily ID Tag print report for ${reportDate} — another execution is in progress`,
            );
            return {
                status: true,
                emailSent: false,
                dryRun: false,
                skipped: true,
                skippedReason: 'in_progress',
                date: reportDate,
                message: `Daily ID Tag print report for ${reportDate} is currently in progress; skipped`,
                attachmentFileName: null,
                recipients,
            };
        }

        try {
            if (!force) {
                const sentRecord = await this.getSentRecord(reportDate);
                if (sentRecord) {
                    return {
                        status: true,
                        emailSent: false,
                        dryRun: false,
                        skipped: true,
                        skippedReason: 'already_sent',
                        alreadySent: true,
                        sentAt: sentRecord.sentAt,
                        date: reportDate,
                        message: `Daily ID Tag print report already sent for ${reportDate}; skipped`,
                        attachmentFileName: null,
                        recipients,
                    };
                }
            }

            const { report, allPages } = await this.buildDailyReportWithPages(reportDate);

            if (report.summary.printedFilesCount === 0 && !sendWhenEmpty) {
                this.logger.log(
                    `No printed ID Tag files yet for ${report.date}; skipping until data is available`,
                );
                return {
                    status: true,
                    emailSent: false,
                    dryRun: false,
                    skipped: true,
                    skippedReason: 'no_data',
                    alreadySent: false,
                    message: `No ID Tag files printed on ${report.date} yet; skipped and will retry on next schedule`,
                    attachmentFileName: null,
                    recipients,
                    ...report,
                };
            }

            if (!to.length) {
                throw new BadRequestException(
                    'No email recipients configured. Provide "to" in request body or set IDTAG_DAILY_REPORT_TO / MAIL_ADMIN.',
                );
            }

            const generatedAt = this.formatGeneratedAt(new Date());
            const attachmentFileName = includeExcel
                ? `IDTAG_Daily_Print_Report_${report.date}.xlsx`
                : null;

            const isNonProd = Boolean(process.env.STATE && process.env.STATE !== 'production');
            const stateTag = isNonProd ? ` [${process.env.STATE}]` : '';
            const urgentSuffix =
                report.summary.totalUrgentPages > 0
                    ? ` | URGENT ${report.summary.totalUrgentPages} หน้า`
                    : '';
            const subject = `[AMEC IDTAG] รายงานการปริ้น ID Tag ประจำวันที่ ${report.date} (${report.summary.totalPrintedPages} ใบ${urgentSuffix})${stateTag}`;

            const attachments = includeExcel
                ? [
                      {
                          filename: attachmentFileName,
                          content: await this.buildExcelBuffer(report, allPages, generatedAt),
                          contentType:
                              'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                      },
                  ]
                : undefined;

            await this.mailService.sendMail({
                from: `ID Tag Print Report <${process.env.MAIL_FROM}>`,
                to,
                cc: cc.length ? cc : undefined,
                bcc: bcc.length ? bcc : undefined,
                subject,
                template: 'amecmfg/idtag/daily-print-report',
                context: {
                    reportDate: report.date,
                    generatedAt,
                    printedFilesCount: report.summary.printedFilesCount,
                    totalPrintedPages: report.summary.totalPrintedPages,
                    urgentFilesCount: report.summary.urgentFilesCount,
                    totalUrgentPages: report.summary.totalUrgentPages,
                    hasPrintedFiles: report.files.length > 0,
                    hasUrgentOrders: report.urgentOrders.length > 0,
                    files: report.files,
                    urgentByFile: report.urgentByFile,
                    urgentOrders: report.urgentOrders,
                    attachmentFileName: attachmentFileName ?? '',
                },
                attachments,
            });

            const sentAt = new Date().toISOString();
            await this.markSent(report.date, {
                sentAt,
                printedFilesCount: report.summary.printedFilesCount,
                totalPrintedPages: report.summary.totalPrintedPages,
                totalUrgentPages: report.summary.totalUrgentPages,
            });

            this.logger.log(
                `Sent daily ID Tag print report for ${report.date} to ${to.join(', ')} (files=${report.summary.printedFilesCount}, pages=${report.summary.totalPrintedPages}, urgent=${report.summary.totalUrgentPages}, excel=${includeExcel})`,
            );

            return {
                status: true,
                emailSent: true,
                dryRun: false,
                skipped: false,
                alreadySent: true,
                sentAt,
                message: `Daily ID Tag print report sent successfully for ${report.date}`,
                attachmentFileName,
                recipients,
                ...report,
            };
        } finally {
            await this.releaseLock(reportDate);
        }
    }
}
