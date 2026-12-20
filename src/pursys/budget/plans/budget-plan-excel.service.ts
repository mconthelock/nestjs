import { BadRequestException, Injectable } from '@nestjs/common';
import * as ExcelJS from 'exceljs';
import {
    BudgetCategory,
    BudgetCategoryScope,
} from 'src/common/Entities/pursys/table/BUDGET_CATEGORIES.entity';
import { BudgetCycleType } from 'src/common/Entities/pursys/table/BUDGET_CYCLES.entity';
import { BudgetLine } from 'src/common/Entities/pursys/table/BUDGET_LINES.entity';
import { BudgetPlan } from 'src/common/Entities/pursys/table/BUDGET_PLANS.entity';
import { FISCAL_MONTH_LABELS } from '../cycles/budget-cycles.service';
import { roundThb } from './budget-payment-calculator.service';

export interface PlanHorizon {
    Y0: number;
    Y1: number;
    Y2: number;
    Y3: number;
    Y4: number;
}

export interface ExcelValidationError {
    row: number;
    categoryId: number | null;
    field: string;
    message: string;
}

export interface ParsedExcelPlanRow {
    rowNumber: number;
    categoryId: number;
    y0OffsetMonths: number;
    y0Months: Record<number, number>;
    y1OffsetMonths: number;
    y1Months: Record<number, number>;
    y2AnnualThb: number;
    y3AnnualThb: number;
    y4AnnualThb: number;
}

export interface ExcelImportValidationResult {
    valid: boolean;
    planId: number;
    cycleType: BudgetCycleType;
    fiscalYear: number;
    lockedUntilMonth: number;
    summary: {
        totalDataRows: number;
        validRows: number;
        errorCount: number;
    };
    errors: ExcelValidationError[];
    parsedRows: ParsedExcelPlanRow[];
}

const MONTH_NAME_BY_NUM = new Map<number, string>(
    FISCAL_MONTH_LABELS.map((m) => [m.fiscalMonth, m.label.toUpperCase()]),
);

const MONTH_NUM_BY_NAME = new Map<string, number>(
    FISCAL_MONTH_LABELS.map((m) => [m.label.toUpperCase(), m.fiscalMonth]),
);

@Injectable()
export class BudgetPlanExcelService {
    async buildTemplateBuffer(params: {
        plan: BudgetPlan;
        cycleType: BudgetCycleType;
        horizon: PlanHorizon;
        lockedUntilMonth: number;
        leafCategories: BudgetCategory[];
        existingLines: BudgetLine[];
    }): Promise<Buffer> {
        const {
            plan,
            cycleType,
            horizon,
            lockedUntilMonth,
            leafCategories,
            existingLines,
        } = params;

        const isReviewCycle =
            cycleType === BudgetCycleType.MYR ||
            cycleType === BudgetCycleType.FYR;

        const lineLookup = this.buildLineLookup(existingLines);

        const workbook = new ExcelJS.Workbook();
        workbook.creator = 'AMEC Budget System';
        workbook.created = new Date();

        const sheet = workbook.addWorksheet('Budget Plan');

        sheet.addRow([
            `Budget Plan Template - Plan #${plan.ID} | FY${plan.FISCAL_YEAR} (${cycleType}) | Cost Center: ${plan.COST_CENTER_ID}`,
        ]);
        sheet.getRow(1).font = { bold: true, size: 13 };

        sheet.addRow([
            `Div: ${plan.DIV_ID ?? '-'} | Dept: ${plan.DEPT_ID ?? '-'} | Y0=${horizon.Y0}, Y1=${horizon.Y1}, Y2=${horizon.Y2}, Y3=${horizon.Y3}, Y4=${horizon.Y4} | Locked Y0 Months: ${lockedUntilMonth > 0 ? `M1..M${lockedUntilMonth}` : 'None'}`,
        ]);
        sheet.getRow(2).font = { italic: true, size: 10 };

        sheet.addRow([
            'Instructions: Edit leaf rows only. Amounts must be non-negative THB (max 2 decimals). Do NOT modify [LOCKED] Y0 months or [READ-ONLY] years.',
        ]);
        sheet.getRow(3).font = { size: 10, color: { argb: 'FF374151' } };

        const headers: string[] = [
            'CATEGORY_ID',
            'MAIN_TYPE_CODE',
            'CATEGORY_CODE',
            'CATEGORY_NAME',
            'SCOPE',
            'GL_ACCOUNT_CODE',
            'Y0_OFFSET_MONTHS',
        ];

        for (let m = 1; m <= 12; m++) {
            const mTag = `Y0_M${String(m).padStart(2, '0')}_${MONTH_NAME_BY_NUM.get(m)}`;
            headers.push(m <= lockedUntilMonth ? `${mTag} [LOCKED]` : mTag);
        }

        headers.push(
            isReviewCycle ? 'Y1_OFFSET_MONTHS [READ-ONLY]' : 'Y1_OFFSET_MONTHS',
        );
        headers.push('Y1_REF_TOTAL_THB [READ-ONLY]');

        for (let m = 1; m <= 12; m++) {
            const mTag = `Y1_M${String(m).padStart(2, '0')}_${MONTH_NAME_BY_NUM.get(m)}`;
            headers.push(isReviewCycle ? `${mTag} [READ-ONLY]` : mTag);
        }

        headers.push(
            isReviewCycle ? 'Y2_ANNUAL_THB [READ-ONLY]' : 'Y2_ANNUAL_THB',
            isReviewCycle ? 'Y3_ANNUAL_THB [READ-ONLY]' : 'Y3_ANNUAL_THB',
            isReviewCycle ? 'Y4_ANNUAL_THB [READ-ONLY]' : 'Y4_ANNUAL_THB',
        );

        const headerRow = sheet.addRow(headers);
        headerRow.font = { bold: true, size: 10 };
        headerRow.alignment = { vertical: 'middle', horizontal: 'center' };
        headerRow.height = 24;

        headers.forEach((h, idx) => {
            const cell = headerRow.getCell(idx + 1);
            const isLockedCol =
                h.includes('[LOCKED]') || h.includes('[READ-ONLY]');
            cell.fill = {
                type: 'pattern',
                pattern: 'solid',
                fgColor: { argb: isLockedCol ? 'FFE5E7EB' : 'FFDBEAFE' },
            };
            cell.border = {
                top: { style: 'thin' },
                left: { style: 'thin' },
                bottom: { style: 'thin' },
                right: { style: 'thin' },
            };
        });

        for (const cat of leafCategories) {
            const y0Lines = Array.from({ length: 12 }, (_, i) =>
                lineLookup.get(this.lineKey(cat.ID, horizon.Y0, i + 1)),
            );
            const y1Lines = Array.from({ length: 12 }, (_, i) =>
                lineLookup.get(this.lineKey(cat.ID, horizon.Y1, i + 1)),
            );
            const y1RefLine = lineLookup.get(
                this.lineKey(cat.ID, horizon.Y1, null),
            );
            const y2Line = lineLookup.get(
                this.lineKey(cat.ID, horizon.Y2, null),
            );
            const y3Line = lineLookup.get(
                this.lineKey(cat.ID, horizon.Y3, null),
            );
            const y4Line = lineLookup.get(
                this.lineKey(cat.ID, horizon.Y4, null),
            );

            const y0Offset =
                y0Lines.find(
                    (l, idx) =>
                        l !== undefined &&
                        idx + 1 > lockedUntilMonth &&
                        l.PAYMENT_OFFSET_MONTHS !== 0,
                )?.PAYMENT_OFFSET_MONTHS ??
                y0Lines.find(
                    (l, idx) => l !== undefined && idx + 1 > lockedUntilMonth,
                )?.PAYMENT_OFFSET_MONTHS ??
                y0Lines.find((l) => l !== undefined)?.PAYMENT_OFFSET_MONTHS ??
                0;
            const y1Offset =
                y1Lines.find((l) => l !== undefined)?.PAYMENT_OFFSET_MONTHS ??
                y1RefLine?.PAYMENT_OFFSET_MONTHS ??
                0;
            const y1RefTotal =
                y1RefLine?.REFERENCE_TOTAL_THB ??
                y1Lines.find((l) => l?.REFERENCE_TOTAL_THB != null)
                    ?.REFERENCE_TOTAL_THB ??
                null;

            const rowValues: Array<string | number | null> = [
                cat.ID,
                cat.MAIN_TYPE_CODE,
                cat.CODE,
                cat.NAME_EN || cat.NAME_TH,
                cat.SCOPE,
                cat.GL_ACCOUNT_CODE ?? '',
                y0Offset,
                ...y0Lines.map((l) => roundThb(Number(l?.AMOUNT_THB ?? 0))),
                y1Offset,
                y1RefTotal !== null ? roundThb(Number(y1RefTotal)) : null,
                ...y1Lines.map((l) => roundThb(Number(l?.AMOUNT_THB ?? 0))),
                roundThb(Number(y2Line?.AMOUNT_THB ?? 0)),
                roundThb(Number(y3Line?.AMOUNT_THB ?? 0)),
                roundThb(Number(y4Line?.AMOUNT_THB ?? 0)),
            ];

            const row = sheet.addRow(rowValues);
            row.eachCell({ includeEmpty: true }, (cell, colNum) => {
                const headerText = headers[colNum - 1] ?? '';
                const isReadOnlyCell =
                    colNum <= 6 ||
                    headerText.includes('[LOCKED]') ||
                    headerText.includes('[READ-ONLY]');

                if (isReadOnlyCell) {
                    cell.fill = {
                        type: 'pattern',
                        pattern: 'solid',
                        fgColor: { argb: 'FFF3F4F6' },
                    };
                }

                if (colNum === 1 || colNum === 7 || colNum === 20) {
                    cell.numFmt = '0';
                } else if (colNum >= 8 && colNum !== 20) {
                    cell.numFmt = '#,##0.00';
                }
            });
        }

        sheet.columns.forEach((col, index) => {
            if (index === 3) {
                col.width = 30;
            } else if (index === 0 || index === 1 || index === 4) {
                col.width = 14;
            } else {
                col.width = 18;
            }
        });

        sheet.views = [{ state: 'frozen', xSplit: 6, ySplit: 4 }];

        const arrayBuffer = await workbook.xlsx.writeBuffer();
        return Buffer.from(arrayBuffer);
    }

    async parseAndValidateWorkbook(params: {
        buffer: Buffer;
        plan: BudgetPlan;
        cycleType: BudgetCycleType;
        horizon: PlanHorizon;
        lockedUntilMonth: number;
        allCategories: BudgetCategory[];
        existingLines: BudgetLine[];
    }): Promise<ExcelImportValidationResult> {
        const {
            buffer,
            plan,
            cycleType,
            horizon,
            lockedUntilMonth,
            allCategories,
            existingLines,
        } = params;

        const workbook = new ExcelJS.Workbook();
        try {
            await workbook.xlsx.load(Uint8Array.from(buffer).buffer);
        } catch {
            throw new BadRequestException(
                'Invalid or corrupted Excel (.xlsx) file',
            );
        }

        const sheet =
            workbook.getWorksheet('Budget Plan') ?? workbook.worksheets[0];
        if (!sheet) {
            throw new BadRequestException(
                'Excel workbook does not contain any worksheet',
            );
        }

        const headerInfo = this.locateHeaderColumns(sheet);
        if (!headerInfo) {
            throw new BadRequestException(
                'Could not find header row containing CATEGORY_ID column',
            );
        }

        const { headerRowNumber, colMap } = headerInfo;
        const categoryMap = new Map<number, BudgetCategory>(
            allCategories.map((c) => [c.ID, c]),
        );
        const childCountMap = new Map<number, number>();
        for (const cat of allCategories) {
            if (cat.PARENT_ID !== null) {
                childCountMap.set(
                    cat.PARENT_ID,
                    (childCountMap.get(cat.PARENT_ID) ?? 0) + 1,
                );
            }
        }
        const existingLineLookup = this.buildLineLookup(existingLines);

        const isReviewCycle =
            cycleType === BudgetCycleType.MYR ||
            cycleType === BudgetCycleType.FYR;

        const errors: ExcelValidationError[] = [];
        const parsedRows: ParsedExcelPlanRow[] = [];
        const seenCategoryIds = new Set<number>();
        let totalDataRows = 0;

        for (
            let rowNum = headerRowNumber + 1;
            rowNum <= sheet.rowCount;
            rowNum++
        ) {
            const row = sheet.getRow(rowNum);
            if (this.isRowEmpty(row, colMap)) {
                continue;
            }
            totalDataRows += 1;

            const rowErrorsStart = errors.length;

            // 1. CATEGORY_ID
            const rawCatVal = this.extractRawCellValue(
                row.getCell(colMap.categoryId).value,
            );
            const catNum = this.parseStrictNumber(rawCatVal);
            if (
                catNum === null ||
                !Number.isInteger(catNum) ||
                catNum <= 0
            ) {
                errors.push({
                    row: rowNum,
                    categoryId: null,
                    field: 'CATEGORY_ID',
                    message: `Invalid CATEGORY_ID '${String(rawCatVal ?? '')}'; must be a positive integer`,
                });
                continue;
            }
            const categoryId = catNum;

            if (seenCategoryIds.has(categoryId)) {
                errors.push({
                    row: rowNum,
                    categoryId,
                    field: 'CATEGORY_ID',
                    message: `Duplicate CATEGORY_ID #${categoryId} in uploaded sheet`,
                });
                continue;
            }
            seenCategoryIds.add(categoryId);

            const category = categoryMap.get(categoryId);
            if (!category) {
                errors.push({
                    row: rowNum,
                    categoryId,
                    field: 'CATEGORY_ID',
                    message: `Budget category #${categoryId} not found`,
                });
                continue;
            }
            if (!category.IS_ACTIVE) {
                errors.push({
                    row: rowNum,
                    categoryId,
                    field: 'CATEGORY_ID',
                    message: `Budget category #${categoryId} (${category.CODE}) is inactive`,
                });
            }
            if (
                !category.IS_LEAF ||
                (childCountMap.get(category.ID) ?? 0) > 0
            ) {
                errors.push({
                    row: rowNum,
                    categoryId,
                    field: 'CATEGORY_ID',
                    message: `Budget category #${categoryId} (${category.CODE}) is not a leaf node; budget input is allowed on leaf categories only`,
                });
            }
            if (
                category.SCOPE === BudgetCategoryScope.DEPT &&
                plan.DEPT_ID &&
                category.OWNER_DEPT_ID !== plan.DEPT_ID
            ) {
                errors.push({
                    row: rowNum,
                    categoryId,
                    field: 'CATEGORY_ID',
                    message: `Category #${categoryId} belongs to department '${category.OWNER_DEPT_ID}', not plan department '${plan.DEPT_ID}'`,
                });
            }

            // 2. Offsets
            const existingY0Offset = this.getExistingOffset(
                existingLineLookup,
                categoryId,
                horizon.Y0,
                lockedUntilMonth,
            );
            const y0OffsetMonths = this.parseOffsetCell(
                row,
                colMap.y0OffsetMonths,
                existingY0Offset,
                rowNum,
                categoryId,
                'Y0_OFFSET_MONTHS',
                errors,
            );

            const existingY1Offset = this.getExistingOffset(
                existingLineLookup,
                categoryId,
                horizon.Y1,
            );
            const y1OffsetMonths = this.parseOffsetCell(
                row,
                colMap.y1OffsetMonths,
                existingY1Offset,
                rowNum,
                categoryId,
                'Y1_OFFSET_MONTHS',
                errors,
            );

            if (isReviewCycle && y1OffsetMonths !== existingY1Offset) {
                errors.push({
                    row: rowNum,
                    categoryId,
                    field: 'Y1_OFFSET_MONTHS',
                    message: `${cycleType} cycle only allows editing Y0; Y1_OFFSET_MONTHS cannot be modified`,
                });
            }

            // 3. Y0 monthly amounts (1..12)
            const y0Months: Record<number, number> = {};
            for (let m = 1; m <= 12; m++) {
                const colIdx = colMap.y0Months[m];
                const fieldName = `Y0_M${String(m).padStart(2, '0')}_${MONTH_NAME_BY_NUM.get(m)}`;
                const existingLine = existingLineLookup.get(
                    this.lineKey(categoryId, horizon.Y0, m),
                );
                const existingAmount = roundThb(
                    Number(existingLine?.AMOUNT_THB ?? 0),
                );

                const parsed =
                    colIdx !== undefined
                        ? this.parseAmountCell(
                              row,
                              colIdx,
                              rowNum,
                              categoryId,
                              fieldName,
                              errors,
                          )
                        : existingAmount;

                if (parsed !== null) {
                    y0Months[m] = parsed;
                    if (
                        isReviewCycle &&
                        m <= lockedUntilMonth &&
                        this.toCents(parsed) !== this.toCents(existingAmount)
                    ) {
                        errors.push({
                            row: rowNum,
                            categoryId,
                            field: fieldName,
                            message: `Month M${m} (${MONTH_NAME_BY_NUM.get(m)}) is locked in ${cycleType} (LOCKED_UNTIL_MONTH=${lockedUntilMonth}); expected ${existingAmount.toFixed(2)}, got ${parsed.toFixed(2)}`,
                        });
                    }
                }
            }

            // 4. Y1 monthly amounts (1..12)
            const y1Months: Record<number, number> = {};
            for (let m = 1; m <= 12; m++) {
                const colIdx = colMap.y1Months[m];
                const fieldName = `Y1_M${String(m).padStart(2, '0')}_${MONTH_NAME_BY_NUM.get(m)}`;
                const existingLine = existingLineLookup.get(
                    this.lineKey(categoryId, horizon.Y1, m),
                );
                const existingAmount = roundThb(
                    Number(existingLine?.AMOUNT_THB ?? 0),
                );

                const parsed =
                    colIdx !== undefined
                        ? this.parseAmountCell(
                              row,
                              colIdx,
                              rowNum,
                              categoryId,
                              fieldName,
                              errors,
                          )
                        : existingAmount;

                if (parsed !== null) {
                    y1Months[m] = parsed;
                    if (
                        isReviewCycle &&
                        this.toCents(parsed) !== this.toCents(existingAmount)
                    ) {
                        errors.push({
                            row: rowNum,
                            categoryId,
                            field: fieldName,
                            message: `${cycleType} cycle only allows editing Y0; ${fieldName} cannot be modified`,
                        });
                    }
                }
            }

            // 5. Y2, Y3, Y4 annual amounts
            const y2AnnualThb = this.parseAnnualYearCell(
                row,
                colMap.y2Annual,
                existingLineLookup.get(this.lineKey(categoryId, horizon.Y2, null)),
                rowNum,
                categoryId,
                'Y2_ANNUAL_THB',
                isReviewCycle,
                cycleType,
                errors,
            );
            const y3AnnualThb = this.parseAnnualYearCell(
                row,
                colMap.y3Annual,
                existingLineLookup.get(this.lineKey(categoryId, horizon.Y3, null)),
                rowNum,
                categoryId,
                'Y3_ANNUAL_THB',
                isReviewCycle,
                cycleType,
                errors,
            );
            const y4AnnualThb = this.parseAnnualYearCell(
                row,
                colMap.y4Annual,
                existingLineLookup.get(this.lineKey(categoryId, horizon.Y4, null)),
                rowNum,
                categoryId,
                'Y4_ANNUAL_THB',
                isReviewCycle,
                cycleType,
                errors,
            );

            if (errors.length === rowErrorsStart) {
                parsedRows.push({
                    rowNumber: rowNum,
                    categoryId,
                    y0OffsetMonths,
                    y0Months,
                    y1OffsetMonths,
                    y1Months,
                    y2AnnualThb,
                    y3AnnualThb,
                    y4AnnualThb,
                });
            }
        }

        if (totalDataRows === 0) {
            errors.push({
                row: headerRowNumber + 1,
                categoryId: null,
                field: 'SHEET',
                message: 'Uploaded worksheet contains no data rows',
            });
        }

        return {
            valid: errors.length === 0,
            planId: plan.ID,
            cycleType,
            fiscalYear: plan.FISCAL_YEAR,
            lockedUntilMonth,
            summary: {
                totalDataRows,
                validRows: parsedRows.length,
                errorCount: errors.length,
            },
            errors,
            parsedRows,
        };
    }

    private locateHeaderColumns(sheet: ExcelJS.Worksheet): {
        headerRowNumber: number;
        colMap: {
            categoryId: number;
            y0OffsetMonths?: number;
            y0Months: Record<number, number>;
            y1OffsetMonths?: number;
            y1Months: Record<number, number>;
            y2Annual?: number;
            y3Annual?: number;
            y4Annual?: number;
        };
    } | null {
        const maxScanRow = Math.min(sheet.rowCount, 15);
        for (let r = 1; r <= maxScanRow; r++) {
            const row = sheet.getRow(r);
            let categoryIdCol: number | undefined;
            const y0Months: Record<number, number> = {};
            const y1Months: Record<number, number> = {};
            let y0OffsetMonths: number | undefined;
            let y1OffsetMonths: number | undefined;
            let y2Annual: number | undefined;
            let y3Annual: number | undefined;
            let y4Annual: number | undefined;

            row.eachCell({ includeEmpty: false }, (cell, colNumber) => {
                const raw = String(this.extractRawCellValue(cell.value) ?? '');
                const normalized = raw
                    .replace(/\[LOCKED\]/gi, '')
                    .replace(/\[READ-ONLY\]/gi, '')
                    .trim()
                    .toUpperCase()
                    .replace(/[\s-]+/g, '_');

                if (normalized === 'CATEGORY_ID') {
                    categoryIdCol = colNumber;
                } else if (normalized === 'Y0_OFFSET_MONTHS') {
                    y0OffsetMonths = colNumber;
                } else if (normalized === 'Y1_OFFSET_MONTHS') {
                    y1OffsetMonths = colNumber;
                } else if (
                    normalized === 'Y2_ANNUAL_THB' ||
                    normalized === 'Y2_ANNUAL' ||
                    normalized === 'Y2'
                ) {
                    y2Annual = colNumber;
                } else if (
                    normalized === 'Y3_ANNUAL_THB' ||
                    normalized === 'Y3_ANNUAL' ||
                    normalized === 'Y3'
                ) {
                    y3Annual = colNumber;
                } else if (
                    normalized === 'Y4_ANNUAL_THB' ||
                    normalized === 'Y4_ANNUAL' ||
                    normalized === 'Y4'
                ) {
                    y4Annual = colNumber;
                } else {
                    const mMatch = normalized.match(
                        /^(Y0|Y1)_(?:M0?(\d{1,2})(?:_[A-Z]+)?|(APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC|JAN|FEB|MAR))$/,
                    );
                    if (mMatch) {
                        const yr = mMatch[1];
                        const monthNum = mMatch[2]
                            ? Number(mMatch[2])
                            : MONTH_NUM_BY_NAME.get(mMatch[3]);
                        if (monthNum && monthNum >= 1 && monthNum <= 12) {
                            if (yr === 'Y0') {
                                y0Months[monthNum] = colNumber;
                            } else {
                                y1Months[monthNum] = colNumber;
                            }
                        }
                    }
                }
            });

            if (categoryIdCol !== undefined) {
                return {
                    headerRowNumber: r,
                    colMap: {
                        categoryId: categoryIdCol,
                        y0OffsetMonths,
                        y0Months,
                        y1OffsetMonths,
                        y1Months,
                        y2Annual,
                        y3Annual,
                        y4Annual,
                    },
                };
            }
        }
        return null;
    }

    private isRowEmpty(
        row: ExcelJS.Row,
        colMap: {
            categoryId: number;
            y0OffsetMonths?: number;
            y0Months: Record<number, number>;
            y1OffsetMonths?: number;
            y1Months: Record<number, number>;
            y2Annual?: number;
            y3Annual?: number;
            y4Annual?: number;
        },
    ): boolean {
        const colsToCheck = [
            colMap.categoryId,
            ...Object.values(colMap.y0Months),
            ...Object.values(colMap.y1Months),
        ];
        if (colMap.y2Annual !== undefined) colsToCheck.push(colMap.y2Annual);
        if (colMap.y3Annual !== undefined) colsToCheck.push(colMap.y3Annual);
        if (colMap.y4Annual !== undefined) colsToCheck.push(colMap.y4Annual);

        for (const c of colsToCheck) {
            const v = this.extractRawCellValue(row.getCell(c).value);
            if (v !== null && v !== undefined && String(v).trim() !== '') {
                return false;
            }
        }
        return true;
    }

    private extractRawCellValue(value: ExcelJS.CellValue): unknown {
        if (value === null || value === undefined) {
            return null;
        }
        if (typeof value === 'object') {
            if ('result' in value) {
                return value.result ?? null;
            }
            if ('richText' in value && Array.isArray(value.richText)) {
                return value.richText.map((t) => t.text ?? '').join('');
            }
            if ('text' in value && typeof value.text === 'string') {
                return value.text;
            }
            if ('error' in value) {
                return NaN;
            }
        }
        return value;
    }

    private parseStrictNumber(raw: unknown): number | null {
        if (raw === null || raw === undefined) {
            return null;
        }
        if (typeof raw === 'number') {
            return Number.isFinite(raw) ? raw : NaN;
        }
        if (typeof raw === 'boolean' || raw instanceof Date) {
            return NaN;
        }
        const cleaned = String(raw).trim().replace(/,/g, '');
        if (!cleaned) {
            return null;
        }
        if (!/^[+-]?\d+(\.\d+)?$/.test(cleaned)) {
            return NaN;
        }
        const num = Number(cleaned);
        return Number.isFinite(num) ? num : NaN;
    }

    private parseOffsetCell(
        row: ExcelJS.Row,
        colIdx: number | undefined,
        fallback: number,
        rowNum: number,
        categoryId: number,
        field: string,
        errors: ExcelValidationError[],
    ): number {
        if (colIdx === undefined) {
            return fallback;
        }
        const raw = this.extractRawCellValue(row.getCell(colIdx).value);
        const parsed = this.parseStrictNumber(raw);
        if (parsed === null) {
            return 0;
        }
        if (
            Number.isNaN(parsed) ||
            !Number.isInteger(parsed) ||
            parsed < -24 ||
            parsed > 60
        ) {
            errors.push({
                row: rowNum,
                categoryId,
                field,
                message: `${field} must be an integer between -24 and 60`,
            });
            return fallback;
        }
        return parsed;
    }

    private parseAmountCell(
        row: ExcelJS.Row,
        colIdx: number,
        rowNum: number,
        categoryId: number,
        field: string,
        errors: ExcelValidationError[],
    ): number | null {
        const raw = this.extractRawCellValue(row.getCell(colIdx).value);
        const parsed = this.parseStrictNumber(raw);
        if (parsed === null) {
            return 0;
        }
        if (Number.isNaN(parsed) || parsed < 0) {
            errors.push({
                row: rowNum,
                categoryId,
                field,
                message: `${field} must be a non-negative THB number`,
            });
            return null;
        }
        if (Math.abs(Math.round(parsed * 100) - parsed * 100) > 1e-6) {
            errors.push({
                row: rowNum,
                categoryId,
                field,
                message: `${field} (${parsed}) must have at most 2 decimal places`,
            });
            return null;
        }
        return roundThb(parsed);
    }

    private parseAnnualYearCell(
        row: ExcelJS.Row,
        colIdx: number | undefined,
        existingLine: BudgetLine | undefined,
        rowNum: number,
        categoryId: number,
        field: string,
        isReviewCycle: boolean,
        cycleType: BudgetCycleType,
        errors: ExcelValidationError[],
    ): number {
        const existingAmount = roundThb(Number(existingLine?.AMOUNT_THB ?? 0));
        if (colIdx === undefined) {
            return existingAmount;
        }
        const parsed = this.parseAmountCell(
            row,
            colIdx,
            rowNum,
            categoryId,
            field,
            errors,
        );
        if (parsed === null) {
            return existingAmount;
        }
        if (
            isReviewCycle &&
            this.toCents(parsed) !== this.toCents(existingAmount)
        ) {
            errors.push({
                row: rowNum,
                categoryId,
                field,
                message: `${cycleType} cycle only allows editing Y0; ${field} cannot be modified`,
            });
        }
        return parsed;
    }

    private getExistingOffset(
        lookup: Map<string, BudgetLine>,
        categoryId: number,
        targetYear: number,
        lockedUntilMonth = 0,
    ): number {
        let fallback: number | undefined;
        for (let m = 1; m <= 12; m++) {
            const line = lookup.get(this.lineKey(categoryId, targetYear, m));
            if (line) {
                const offset = line.PAYMENT_OFFSET_MONTHS ?? 0;
                if (m > lockedUntilMonth && offset !== 0) {
                    return offset;
                }
                if (m > lockedUntilMonth && fallback === undefined) {
                    fallback = offset;
                }
                if (fallback === undefined) {
                    fallback = offset;
                }
            }
        }
        return fallback ?? 0;
    }

    private buildLineLookup(lines: BudgetLine[]): Map<string, BudgetLine> {
        const map = new Map<string, BudgetLine>();
        for (const line of lines) {
            map.set(
                this.lineKey(
                    line.CATEGORY_ID,
                    line.TARGET_YEAR,
                    line.FISCAL_MONTH,
                ),
                line,
            );
        }
        return map;
    }

    private lineKey(
        categoryId: number,
        targetYear: number,
        fiscalMonth: number | null,
    ): string {
        return `${categoryId}:${targetYear}:${fiscalMonth ?? 'NULL'}`;
    }

    private toCents(amount: number): number {
        return Math.round(amount * 100);
    }
}
