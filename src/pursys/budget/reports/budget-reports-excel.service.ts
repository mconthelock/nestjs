import { BadRequestException, Injectable } from '@nestjs/common';
import * as ExcelJS from 'exceljs';
import { BudgetActor } from '../common/budget-rbac';
import { BudgetReportsService } from './budget-reports.service';
import {
    BudgetReportType,
    ExportReportQueryDto,
} from './dto/report-queries.dto';
import { PENDING_APPROVAL_LABEL } from './in-review-budget.provider';

const THB_NUM_FMT = '#,##0.00';
const PCT_NUM_FMT = '0.00"%"';

@Injectable()
export class BudgetReportsExcelService {
    constructor(private readonly reportsService: BudgetReportsService) {}

    async exportReport(
        reportTypeParam: string,
        query: ExportReportQueryDto | undefined,
        actor: BudgetActor,
    ): Promise<{ buffer: Buffer; filename: string; reportType: BudgetReportType }> {
        const reportType = this.parseReportType(reportTypeParam);

        switch (reportType) {
            case BudgetReportType.ACTUAL_VS_BUDGET: {
                const data = await this.reportsService.getActualVsBudgetReport(
                    query,
                    actor,
                );
                const buffer = await this.buildActualVsBudgetWorkbook(data);
                return {
                    reportType,
                    buffer,
                    filename: `budget-report-actual-vs-budget-fy${data.fiscalYear}.xlsx`,
                };
            }
            case BudgetReportType.VARIANCE: {
                const data = await this.reportsService.getVarianceReport(
                    query,
                    actor,
                );
                const buffer = await this.buildVarianceWorkbook(data);
                return {
                    reportType,
                    buffer,
                    filename: `budget-report-variance-fy${data.fiscalYear}.xlsx`,
                };
            }
            case BudgetReportType.FIVE_YEAR: {
                const data = await this.reportsService.getFiveYearReport(
                    query,
                    actor,
                );
                const buffer = await this.buildFiveYearWorkbook(data);
                return {
                    reportType,
                    buffer,
                    filename: `budget-report-five-year-fy${data.baseFiscalYear}.xlsx`,
                };
            }
            case BudgetReportType.SHARED_POOL_USAGE: {
                const data = await this.reportsService.getSharedPoolUsageReport(
                    query,
                    actor,
                );
                const buffer = await this.buildSharedPoolWorkbook(data);
                const fyTag = data.fiscalYear ? `-fy${data.fiscalYear}` : '';
                return {
                    reportType,
                    buffer,
                    filename: `budget-report-shared-pool-usage${fyTag}.xlsx`,
                };
            }
            case BudgetReportType.CASH_FLOW: {
                const data = await this.reportsService.getCashFlowReport(
                    query,
                    actor,
                );
                const buffer = await this.buildCashFlowWorkbook(data);
                const fyTag = data.fiscalYearFilter
                    ? `-fy${data.fiscalYearFilter}`
                    : '';
                return {
                    reportType,
                    buffer,
                    filename: `budget-report-cash-flow${fyTag}.xlsx`,
                };
            }
        }
    }

    parseReportType(raw: string): BudgetReportType {
        const normalized = String(raw ?? '')
            .trim()
            .toLowerCase();
        const valid = Object.values(BudgetReportType);
        if (!valid.includes(normalized as BudgetReportType)) {
            throw new BadRequestException(
                `Unsupported reportType '${raw}'. Allowed values: ${valid.join(', ')}`,
            );
        }
        return normalized as BudgetReportType;
    }

    private async buildActualVsBudgetWorkbook(
        data: Awaited<ReturnType<BudgetReportsService['getActualVsBudgetReport']>>,
    ): Promise<Buffer> {
        const wb = this.createWorkbook();
        const sheet = wb.addWorksheet('Actual vs Budget');

        this.addBanner(
            sheet,
            `Budget vs. Commitment vs. Actual Report (FY${data.fiscalYear})`,
            `Mode: ${data.mode}${data.upToMonth ? ` (M1..M${data.upToMonth})` : ''}${data.fiscalMonth ? ` (M${data.fiscalMonth})` : ''} | Visibility: ${data.includeInReview ? `Includes ${PENDING_APPROVAL_LABEL}` : 'Approved Only'}`,
        );

        const headers = [
            'DIV_ID',
            'DEPT_ID',
            'COST_CENTER_ID',
            'MAIN_TYPE',
            'CATEGORY_CODE',
            'CATEGORY_NAME',
            'GL_ACCOUNT',
            'CYCLE',
            'STATUS',
            'BUDGET_THB',
            'COMMITTED_THB',
            'ACTUAL_THB',
            'USED_THB',
            'AVAILABLE_THB',
            'UTILIZATION_PCT',
        ];
        this.addHeaderRow(sheet, headers);

        for (const r of data.rows) {
            const row = sheet.addRow([
                r.divId ?? '-',
                r.deptId ?? '-',
                r.costCenterId,
                r.mainTypeCode,
                r.categoryCode,
                r.categoryNameTh,
                r.glAccountCode ?? '-',
                r.cycleType ?? '-',
                r.statusLabel,
                r.budgetThb,
                r.committedThb,
                r.actualThb,
                r.usedThb,
                r.availableThb,
                r.utilizationPct,
            ]);
            this.formatNumericCells(row, [10, 11, 12, 13, 14], [15]);
        }

        const totalRow = sheet.addRow([
            'TOTAL',
            '',
            '',
            '',
            '',
            '',
            '',
            '',
            '',
            data.totals.budgetThb,
            data.totals.committedThb,
            data.totals.actualThb,
            data.totals.usedThb,
            data.totals.availableThb,
            data.totals.utilizationPct,
        ]);
        totalRow.font = { bold: true };
        this.formatNumericCells(totalRow, [10, 11, 12, 13, 14], [15]);
        this.autoSizeColumns(sheet);

        return Buffer.from(await wb.xlsx.writeBuffer());
    }

    private async buildVarianceWorkbook(
        data: Awaited<ReturnType<BudgetReportsService['getVarianceReport']>>,
    ): Promise<Buffer> {
        const wb = this.createWorkbook();
        const sheet = wb.addWorksheet('Variance Analysis');

        this.addBanner(
            sheet,
            `Budget Variance Analysis Report (FY${data.fiscalYear})`,
            `OB vs MYR vs FYR vs Actual${data.upToMonth ? ` (M1..M${data.upToMonth})` : ''} | Visibility: ${data.includeInReview ? `Includes ${PENDING_APPROVAL_LABEL}` : 'Approved Only'}`,
        );

        const headers = [
            'DIV_ID',
            'DEPT_ID',
            'COST_CENTER_ID',
            'MAIN_TYPE',
            'CATEGORY_CODE',
            'CATEGORY_NAME',
            'GL_ACCOUNT',
            'STATUS',
            'OB_THB',
            'MYR_THB',
            'FYR_THB',
            'LATEST_BUDGET_THB',
            'COMMITTED_THB',
            'ACTUAL_THB',
            'MYR_VS_OB_THB',
            'MYR_VS_OB_PCT',
            'FYR_VS_MYR_THB',
            'FYR_VS_MYR_PCT',
            'ACTUAL_VS_OB_THB',
            'ACTUAL_VS_OB_PCT',
            'ACTUAL_VS_LATEST_THB',
            'ACTUAL_VS_LATEST_PCT',
        ];
        this.addHeaderRow(sheet, headers);

        for (const r of data.rows) {
            const row = sheet.addRow([
                r.divId ?? '-',
                r.deptId ?? '-',
                r.costCenterId,
                r.mainTypeCode,
                r.categoryCode,
                r.categoryNameTh,
                r.glAccountCode ?? '-',
                r.statusLabel,
                r.obBudgetThb,
                r.myrBudgetThb,
                r.fyrBudgetThb,
                r.latestBudgetThb,
                r.committedThb,
                r.actualThb,
                r.myrVsOb.diffThb,
                r.myrVsOb.diffPct ?? 'N/A',
                r.fyrVsMyr.diffThb,
                r.fyrVsMyr.diffPct ?? 'N/A',
                r.actualVsOb.diffThb,
                r.actualVsOb.diffPct ?? 'N/A',
                r.actualVsLatest.diffThb,
                r.actualVsLatest.diffPct ?? 'N/A',
            ]);
            this.formatNumericCells(
                row,
                [9, 10, 11, 12, 13, 14, 15, 17, 19, 21],
                [16, 18, 20, 22],
            );
        }

        const totalRow = sheet.addRow([
            'TOTAL',
            '',
            '',
            '',
            '',
            '',
            '',
            '',
            data.totals.obBudgetThb,
            data.totals.myrBudgetThb,
            data.totals.fyrBudgetThb,
            data.totals.latestBudgetThb,
            data.totals.committedThb,
            data.totals.actualThb,
            data.totals.myrVsOb.diffThb,
            data.totals.myrVsOb.diffPct ?? 'N/A',
            data.totals.fyrVsMyr.diffThb,
            data.totals.fyrVsMyr.diffPct ?? 'N/A',
            data.totals.actualVsOb.diffThb,
            data.totals.actualVsOb.diffPct ?? 'N/A',
            data.totals.actualVsLatest.diffThb,
            data.totals.actualVsLatest.diffPct ?? 'N/A',
        ]);
        totalRow.font = { bold: true };
        this.formatNumericCells(
            totalRow,
            [9, 10, 11, 12, 13, 14, 15, 17, 19, 21],
            [16, 18, 20, 22],
        );
        this.autoSizeColumns(sheet);

        return Buffer.from(await wb.xlsx.writeBuffer());
    }

    private async buildFiveYearWorkbook(
        data: Awaited<ReturnType<BudgetReportsService['getFiveYearReport']>>,
    ): Promise<Buffer> {
        const wb = this.createWorkbook();
        const sheet = wb.addWorksheet('5-Year Plan');

        this.addBanner(
            sheet,
            `5-Year Budget Plan Overview (FY${data.horizon.Y0} - FY${data.horizon.Y4})`,
            `Visibility: ${data.includeInReview ? `Includes ${PENDING_APPROVAL_LABEL}` : 'Approved Only'}`,
        );

        const headers = [
            'DIV_ID',
            'DEPT_ID',
            'COST_CENTER_ID',
            'MAIN_TYPE_CODE',
            'MAIN_TYPE_NAME',
            'CYCLE',
            'STATUS',
            `Y0 (FY${data.horizon.Y0})`,
            `Y1 (FY${data.horizon.Y1})`,
            `Y2 (FY${data.horizon.Y2})`,
            `Y3 (FY${data.horizon.Y3})`,
            `Y4 (FY${data.horizon.Y4})`,
            'FIVE_YEAR_TOTAL_THB',
        ];
        this.addHeaderRow(sheet, headers);

        for (const r of data.rows) {
            const row = sheet.addRow([
                r.divId ?? '-',
                r.deptId ?? '-',
                r.costCenterId,
                r.mainTypeCode,
                r.mainTypeNameTh,
                r.cycleType ?? '-',
                r.statusLabel,
                r.Y0,
                r.Y1,
                r.Y2,
                r.Y3,
                r.Y4,
                r.fiveYearTotalThb,
            ]);
            this.formatNumericCells(row, [8, 9, 10, 11, 12, 13], []);
        }

        const totalRow = sheet.addRow([
            'TOTAL',
            '',
            '',
            '',
            '',
            '',
            '',
            data.totals.Y0,
            data.totals.Y1,
            data.totals.Y2,
            data.totals.Y3,
            data.totals.Y4,
            data.totals.fiveYearTotalThb,
        ]);
        totalRow.font = { bold: true };
        this.formatNumericCells(totalRow, [8, 9, 10, 11, 12, 13], []);
        this.autoSizeColumns(sheet);

        return Buffer.from(await wb.xlsx.writeBuffer());
    }

    private async buildSharedPoolWorkbook(
        data: Awaited<
            ReturnType<BudgetReportsService['getSharedPoolUsageReport']>
        >,
    ): Promise<Buffer> {
        const wb = this.createWorkbook();

        const poolSheet = wb.addWorksheet('Shared Pools');
        this.addBanner(
            poolSheet,
            `Shared Pool Usage Summary${data.fiscalYear ? ` (FY${data.fiscalYear})` : ''}`,
            `Visibility: ${data.includeInReview ? `Includes ${PENDING_APPROVAL_LABEL}` : 'Approved Only'}`,
        );

        this.addHeaderRow(poolSheet, [
            'CATEGORY_ID',
            'CODE',
            'NAME',
            'OWNER_DEPT_ID',
            'GL_ACCOUNT',
            'STATUS',
            'BUDGET_THB',
            'COMMITTED_THB',
            'ACTUAL_THB',
            'TOTAL_USED_THB',
            'AVAILABLE_THB',
            'UTILIZATION_PCT',
            'CONSUMER_COUNT',
        ]);

        for (const p of data.pools) {
            const row = poolSheet.addRow([
                p.categoryId,
                p.code,
                p.nameTh,
                p.ownerDeptId ?? '-',
                p.glAccountCode ?? '-',
                p.statusLabel,
                p.totalBudgetThb,
                p.committedThb,
                p.actualThb,
                p.totalUsedThb,
                p.availableThb,
                p.utilizationPct,
                p.consumerCount,
            ]);
            this.formatNumericCells(row, [7, 8, 9, 10, 11], [12]);
        }

        const poolTotal = poolSheet.addRow([
            'TOTAL',
            '',
            '',
            '',
            '',
            '',
            data.summary.totalBudgetThb,
            data.summary.totalCommittedThb,
            data.summary.totalActualThb,
            data.summary.totalUsedThb,
            data.summary.totalAvailableThb,
            data.summary.utilizationPct,
            data.consumers.length,
        ]);
        poolTotal.font = { bold: true };
        this.formatNumericCells(poolTotal, [7, 8, 9, 10, 11], [12]);
        this.autoSizeColumns(poolSheet);

        const consumerSheet = wb.addWorksheet('Consumer Breakdown');
        this.addBanner(
            consumerSheet,
            'Shared Pool Consumer Breakdown',
            `Total Consumers: ${data.consumers.length}`,
        );
        this.addHeaderRow(consumerSheet, [
            'POOL_CODE',
            'POOL_NAME',
            'CONSUMER_DIV_ID',
            'CONSUMER_DEPT_ID',
            'CONSUMER_COST_CENTER_ID',
            'COMMITTED_THB',
            'ACTUAL_THB',
            'TOTAL_USED_THB',
            'SHARE_OF_POOL_PCT',
            'TX_COUNT',
            'LAST_TX_DATE',
        ]);
        for (const c of data.consumers) {
            const row = consumerSheet.addRow([
                c.categoryCode,
                c.categoryNameTh,
                c.consumerDivId ?? '-',
                c.consumerDeptId ?? '-',
                c.consumerCostCenterId,
                c.committedThb,
                c.actualThb,
                c.totalUsedThb,
                c.shareOfPoolUsagePct,
                c.txCount,
                c.lastTxDate ?? '-',
            ]);
            this.formatNumericCells(row, [6, 7, 8], [9]);
        }
        this.autoSizeColumns(consumerSheet);

        return Buffer.from(await wb.xlsx.writeBuffer());
    }

    private async buildCashFlowWorkbook(
        data: Awaited<ReturnType<BudgetReportsService['getCashFlowReport']>>,
    ): Promise<Buffer> {
        const wb = this.createWorkbook();
        const sheet = wb.addWorksheet('Cash Flow Forecast');

        this.addBanner(
            sheet,
            'Cash Flow / Payment Plan Forecast',
            `Years Spanned: ${data.summary.fiscalYearsSpanned.join(', ') || '-'} | Visibility: ${data.includeInReview ? `Includes ${PENDING_APPROVAL_LABEL}` : 'Approved Only'}`,
        );

        this.addHeaderRow(sheet, [
            'PAYMENT_FY',
            'PAYMENT_FISCAL_MONTH',
            'CALENDAR_YEAR',
            'CALENDAR_MONTH',
            'PERIOD_LABEL',
            'STATUS',
            'APPROVED_THB',
            'PENDING_APPROVAL_THB',
            'MANUAL_OVERRIDE_THB',
            'AUTO_CALCULATED_THB',
            'TOTAL_OUTFLOW_THB',
            'LINE_COUNT',
        ]);

        for (const m of data.monthlyForecast) {
            const row = sheet.addRow([
                m.paymentFiscalYear,
                m.paymentFiscalMonth,
                m.calendarYear,
                m.calendarMonth,
                m.yearMonthLabel,
                m.statusLabel,
                m.approvedAmountThb,
                m.pendingApprovalAmountThb,
                m.manualOverrideAmountThb,
                m.autoCalculatedAmountThb,
                m.totalPaymentAmountThb,
                m.lineCount,
            ]);
            this.formatNumericCells(row, [7, 8, 9, 10, 11], []);
        }

        const totalRow = sheet.addRow([
            'TOTAL',
            '',
            '',
            '',
            '',
            '',
            data.summary.approvedAmountThb,
            data.summary.pendingApprovalAmountThb,
            data.summary.manualOverrideAmountThb,
            data.summary.autoCalculatedAmountThb,
            data.summary.totalPaymentAmountThb,
            '',
        ]);
        totalRow.font = { bold: true };
        this.formatNumericCells(totalRow, [7, 8, 9, 10, 11], []);
        this.autoSizeColumns(sheet);

        return Buffer.from(await wb.xlsx.writeBuffer());
    }

    private createWorkbook(): ExcelJS.Workbook {
        const workbook = new ExcelJS.Workbook();
        workbook.creator = 'AMEC Budget System';
        workbook.created = new Date();
        return workbook;
    }

    private addBanner(
        sheet: ExcelJS.Worksheet,
        title: string,
        subtitle: string,
    ): void {
        const titleRow = sheet.addRow([title]);
        titleRow.font = { bold: true, size: 13 };
        const subRow = sheet.addRow([subtitle]);
        subRow.font = { italic: true, size: 10, color: { argb: 'FF4B5563' } };
        sheet.addRow([]);
    }

    private addHeaderRow(sheet: ExcelJS.Worksheet, headers: string[]): void {
        const headerRow = sheet.addRow(headers);
        headerRow.font = { bold: true, size: 10 };
        headerRow.alignment = { vertical: 'middle', horizontal: 'center' };
        headerRow.height = 22;

        headers.forEach((_, idx) => {
            const cell = headerRow.getCell(idx + 1);
            cell.fill = {
                type: 'pattern',
                pattern: 'solid',
                fgColor: { argb: 'FFDBEAFE' },
            };
            cell.border = {
                top: { style: 'thin' },
                left: { style: 'thin' },
                bottom: { style: 'thin' },
                right: { style: 'thin' },
            };
        });
    }

    private formatNumericCells(
        row: ExcelJS.Row,
        thbCols: number[],
        pctCols: number[],
    ): void {
        for (const col of thbCols) {
            const cell = row.getCell(col);
            if (typeof cell.value === 'number') {
                cell.numFmt = THB_NUM_FMT;
                cell.alignment = { horizontal: 'right' };
            }
        }
        for (const col of pctCols) {
            const cell = row.getCell(col);
            if (typeof cell.value === 'number') {
                cell.numFmt = PCT_NUM_FMT;
                cell.alignment = { horizontal: 'right' };
            }
        }
    }

    private autoSizeColumns(sheet: ExcelJS.Worksheet): void {
        sheet.columns.forEach((column) => {
            let maxLen = 12;
            column.eachCell?.({ includeEmpty: false }, (cell) => {
                const len = String(cell.value ?? '').length;
                if (len + 2 > maxLen) {
                    maxLen = Math.min(len + 2, 42);
                }
            });
            column.width = maxLen;
        });
    }
}
