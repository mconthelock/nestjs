import { BadRequestException, Injectable } from '@nestjs/common';
import { FISCAL_MONTH_LABELS } from '../cycles/budget-cycles.service';

export interface PaymentPlanSlot {
    paymentFiscalYear: number;
    paymentFiscalMonth: number;
    paymentAmountThb: number;
    isManualOverride: boolean;
}

export interface PaymentCalculationInput {
    categoryId?: number;
    targetYear: number;
    fiscalMonth: number;
    amountThb: number;
    paymentOffsetMonths: number;
    existingPaymentPlans?: PaymentPlanSlot[];
}

export interface PaymentCalculationLineResult {
    categoryId: number | null;
    targetYear: number;
    fiscalMonth: number;
    amountThb: number;
    paymentOffsetMonths: number;
    isManualOverridePreserved: boolean;
    manualTotalThb: number;
    unallocatedThb: number;
    paymentPlans: PaymentPlanSlot[];
}

export interface MonthlyCashOutflowSummaryItem {
    paymentFiscalYear: number;
    paymentFiscalMonth: number;
    monthLabel: string;
    totalPaymentAmountThb: number;
}

export interface PaymentPreviewResult {
    lines: PaymentCalculationLineResult[];
    monthlyCashOutflowSummary: MonthlyCashOutflowSummaryItem[];
    totalBudgetAmountThb: number;
    totalPaymentAmountThb: number;
}

export function roundThb(value: number): number {
    return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function getFiscalMonthLabel(fiscalMonth: number): string {
    return (
        FISCAL_MONTH_LABELS.find((m) => m.fiscalMonth === fiscalMonth)?.label ??
        `M${fiscalMonth}`
    );
}

@Injectable()
export class BudgetPaymentCalculatorService {
    /**
     * Shifts (targetYear, fiscalMonth [1=Apr..12=Mar]) by offsetMonths,
     * handling cross-fiscal-year and multi-year rollovers cleanly.
     */
    shiftFiscalMonth(
        targetYear: number,
        fiscalMonth: number,
        offsetMonths: number,
    ): { paymentFiscalYear: number; paymentFiscalMonth: number } {
        if (!Number.isInteger(targetYear)) {
            throw new BadRequestException('targetYear must be an integer');
        }
        if (
            !Number.isInteger(fiscalMonth) ||
            fiscalMonth < 1 ||
            fiscalMonth > 12
        ) {
            throw new BadRequestException(
                'fiscalMonth must be an integer between 1 and 12 (1=Apr..12=Mar)',
            );
        }
        if (!Number.isInteger(offsetMonths)) {
            throw new BadRequestException(
                'paymentOffsetMonths must be an integer',
            );
        }

        const totalMonths = targetYear * 12 + (fiscalMonth - 1) + offsetMonths;
        const paymentFiscalYear = Math.floor(totalMonths / 12);
        const paymentFiscalMonth = (((totalMonths % 12) + 12) % 12) + 1;

        return { paymentFiscalYear, paymentFiscalMonth };
    }

    calculateLinePaymentPlans(
        input: PaymentCalculationInput,
    ): PaymentCalculationLineResult {
        const amountThb = roundThb(Number(input.amountThb ?? 0));
        if (Number.isNaN(amountThb) || amountThb < 0) {
            throw new BadRequestException(
                'amountThb must be a non-negative number',
            );
        }

        const manualOverrides = (input.existingPaymentPlans ?? []).filter(
            (slot) => Boolean(slot.isManualOverride),
        );

        if (manualOverrides.length > 0) {
            const preserved = manualOverrides.map((slot) => ({
                paymentFiscalYear: slot.paymentFiscalYear,
                paymentFiscalMonth: slot.paymentFiscalMonth,
                paymentAmountThb: roundThb(Number(slot.paymentAmountThb)),
                isManualOverride: true,
            }));
            const manualTotalThb = roundThb(
                preserved.reduce((sum, s) => sum + s.paymentAmountThb, 0),
            );
            return {
                categoryId: input.categoryId ?? null,
                targetYear: input.targetYear,
                fiscalMonth: input.fiscalMonth,
                amountThb,
                paymentOffsetMonths: input.paymentOffsetMonths,
                isManualOverridePreserved: true,
                manualTotalThb,
                unallocatedThb: roundThb(amountThb - manualTotalThb),
                paymentPlans: preserved,
            };
        }

        const shifted = this.shiftFiscalMonth(
            input.targetYear,
            input.fiscalMonth,
            input.paymentOffsetMonths,
        );

        return {
            categoryId: input.categoryId ?? null,
            targetYear: input.targetYear,
            fiscalMonth: input.fiscalMonth,
            amountThb,
            paymentOffsetMonths: input.paymentOffsetMonths,
            isManualOverridePreserved: false,
            manualTotalThb: 0,
            unallocatedThb: 0,
            paymentPlans: [
                {
                    paymentFiscalYear: shifted.paymentFiscalYear,
                    paymentFiscalMonth: shifted.paymentFiscalMonth,
                    paymentAmountThb: amountThb,
                    isManualOverride: false,
                },
            ],
        };
    }

    previewPayments(items: PaymentCalculationInput[]): PaymentPreviewResult {
        const lines = items.map((item) => this.calculateLinePaymentPlans(item));
        const monthlyCashOutflowSummary = this.summarizeCashOutflow(
            lines.flatMap((line) => line.paymentPlans),
        );

        const totalBudgetAmountThb = roundThb(
            lines.reduce((sum, l) => sum + l.amountThb, 0),
        );
        const totalPaymentAmountThb = roundThb(
            monthlyCashOutflowSummary.reduce(
                (sum, s) => sum + s.totalPaymentAmountThb,
                0,
            ),
        );

        return {
            lines,
            monthlyCashOutflowSummary,
            totalBudgetAmountThb,
            totalPaymentAmountThb,
        };
    }

    summarizeCashOutflow(
        slots: Array<{
            paymentFiscalYear: number;
            paymentFiscalMonth: number;
            paymentAmountThb: number;
        }>,
    ): MonthlyCashOutflowSummaryItem[] {
        const map = new Map<string, MonthlyCashOutflowSummaryItem>();

        for (const slot of slots) {
            const key = `${slot.paymentFiscalYear}-${String(slot.paymentFiscalMonth).padStart(2, '0')}`;
            const existing = map.get(key);
            const amount = roundThb(Number(slot.paymentAmountThb ?? 0));
            if (existing) {
                existing.totalPaymentAmountThb = roundThb(
                    existing.totalPaymentAmountThb + amount,
                );
            } else {
                map.set(key, {
                    paymentFiscalYear: slot.paymentFiscalYear,
                    paymentFiscalMonth: slot.paymentFiscalMonth,
                    monthLabel: getFiscalMonthLabel(slot.paymentFiscalMonth),
                    totalPaymentAmountThb: amount,
                });
            }
        }

        return Array.from(map.values()).sort(
            (a, b) =>
                a.paymentFiscalYear - b.paymentFiscalYear ||
                a.paymentFiscalMonth - b.paymentFiscalMonth,
        );
    }
}
