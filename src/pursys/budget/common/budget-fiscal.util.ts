import { BadRequestException } from '@nestjs/common';
import { BudgetCycleType } from 'src/common/Entities/pursys/table/BUDGET_CYCLES.entity';
import { BudgetPlan } from 'src/common/Entities/pursys/table/BUDGET_PLANS.entity';
import { roundThb } from '../plans/budget-payment-calculator.service';

export const CYCLE_TYPE_PRIORITY: Record<BudgetCycleType, number> = {
    [BudgetCycleType.OB]: 1,
    [BudgetCycleType.MYR]: 2,
    [BudgetCycleType.FYR]: 3,
};

const ISO_DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Parses a strict YYYY-MM-DD date string and validates that it is a real calendar date.
 */
export function parseIsoDateParts(dateStr: string): {
    year: number;
    month: number;
    day: number;
} {
    const trimmed = String(dateStr ?? '').trim();
    const match = ISO_DATE_REGEX.exec(trimmed);
    if (!match) {
        throw new BadRequestException(
            `Invalid date '${dateStr}'. Expected format YYYY-MM-DD`,
        );
    }

    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);

    const probe = new Date(Date.UTC(year, month - 1, day));
    if (
        probe.getUTCFullYear() !== year ||
        probe.getUTCMonth() !== month - 1 ||
        probe.getUTCDate() !== day
    ) {
        throw new BadRequestException(`Invalid calendar date '${dateStr}'`);
    }

    return { year, month, day };
}

/**
 * Converts a YYYY-MM-DD calendar date to fiscal year and fiscal month (1=Apr..12=Mar).
 * Example: 2026-04-01 -> { fiscalYear: 2026, fiscalMonth: 1 },
 *          2027-03-31 -> { fiscalYear: 2026, fiscalMonth: 12 }.
 */
export function calendarDateToFiscalPeriod(dateStr: string): {
    fiscalYear: number;
    fiscalMonth: number;
} {
    const { year, month } = parseIsoDateParts(dateStr);
    if (month >= 4) {
        return { fiscalYear: year, fiscalMonth: month - 3 };
    }
    return { fiscalYear: year - 1, fiscalMonth: month + 9 };
}

/**
 * Returns inclusive YYYY-MM-DD date bounds from Apr (fiscalMonth 1) through upToFiscalMonth (1..12).
 */
export function fiscalPeriodToDateRange(
    fiscalYear: number,
    upToFiscalMonth: number,
): { startDate: string; endDate: string } {
    if (!Number.isInteger(fiscalYear)) {
        throw new BadRequestException('fiscalYear must be an integer');
    }
    if (
        !Number.isInteger(upToFiscalMonth) ||
        upToFiscalMonth < 1 ||
        upToFiscalMonth > 12
    ) {
        throw new BadRequestException(
            'txMonth must be an integer between 1 and 12 (1=Apr..12=Mar)',
        );
    }

    const startDate = `${fiscalYear}-04-01`;
    const calYear = upToFiscalMonth <= 9 ? fiscalYear : fiscalYear + 1;
    const calMonth =
        upToFiscalMonth <= 9 ? upToFiscalMonth + 3 : upToFiscalMonth - 9;
    const lastDay = new Date(Date.UTC(calYear, calMonth, 0)).getUTCDate();

    const endDate = `${calYear}-${String(calMonth).padStart(2, '0')}-${String(
        lastDay,
    ).padStart(2, '0')}`;

    return { startDate, endDate };
}

export function roundExchangeRate(rate: number): number {
    return Math.round((rate + Number.EPSILON) * 1_000_000) / 1_000_000;
}

/**
 * Converts a foreign-currency or THB amount into THB using doc exchange rate.
 * Normalizes EXCHANGE_RATE to 6 decimal places matching decimal(18, 6).
 */
export function convertToThb(params: {
    origAmount?: number;
    amountThb?: number;
    origCurrency?: string;
    exchangeRate?: number;
}): {
    origCurrency: string;
    origAmount: number;
    exchangeRate: number;
    amountThb: number;
} {
    const currency =
        (params.origCurrency ?? 'THB').trim().toUpperCase() || 'THB';

    const hasOrigAmount =
        params.origAmount !== undefined && params.origAmount !== null;
    const hasAmountThb =
        params.amountThb !== undefined && params.amountThb !== null;

    if (!hasOrigAmount && !hasAmountThb) {
        throw new BadRequestException(
            'Either ORIG_AMOUNT or AMOUNT_THB must be provided',
        );
    }

    if (currency !== 'THB') {
        if (!hasOrigAmount) {
            throw new BadRequestException(
                `ORIG_AMOUNT is required for foreign currency '${currency}'`,
            );
        }
        if (
            params.exchangeRate === undefined ||
            params.exchangeRate === null ||
            !Number.isFinite(Number(params.exchangeRate))
        ) {
            throw new BadRequestException(
                `Positive EXCHANGE_RATE is required for foreign currency '${currency}'`,
            );
        }
        const rate = roundExchangeRate(Number(params.exchangeRate));
        if (rate <= 0) {
            throw new BadRequestException(
                `Positive EXCHANGE_RATE is required for foreign currency '${currency}'`,
            );
        }
        const origAmount = roundThb(Number(params.origAmount));
        return {
            origCurrency: currency,
            origAmount,
            exchangeRate: rate,
            amountThb: roundThb(origAmount * rate),
        };
    }

    const rate =
        params.exchangeRate !== undefined && params.exchangeRate !== null
            ? roundExchangeRate(Number(params.exchangeRate))
            : 1;
    if (!Number.isFinite(rate) || rate !== 1) {
        throw new BadRequestException(
            'EXCHANGE_RATE must be 1 for THB transactions',
        );
    }

    const origAmount = roundThb(
        Number(hasOrigAmount ? params.origAmount : params.amountThb),
    );
    const amountThb = roundThb(
        Number(hasAmountThb ? params.amountThb : params.origAmount),
    );

    if (hasOrigAmount && hasAmountThb && origAmount !== amountThb) {
        throw new BadRequestException(
            `ORIG_AMOUNT (${origAmount.toFixed(2)}) and AMOUNT_THB (${amountThb.toFixed(2)}) must match for THB transactions`,
        );
    }

    return {
        origCurrency: 'THB',
        origAmount,
        exchangeRate: 1,
        amountThb,
    };
}

function comparePlanPriority(a: BudgetPlan, b: BudgetPlan): number {
    const snapDiff = (b.IS_SNAPSHOT ? 1 : 0) - (a.IS_SNAPSHOT ? 1 : 0);
    if (snapDiff !== 0) {
        return snapDiff;
    }

    const aType = a.cycle?.CYCLE_TYPE ?? a.CYCLE_TYPE;
    const bType = b.cycle?.CYCLE_TYPE ?? b.CYCLE_TYPE;
    const typeDiff =
        (CYCLE_TYPE_PRIORITY[bType] ?? 0) - (CYCLE_TYPE_PRIORITY[aType] ?? 0);
    if (typeDiff !== 0) {
        return typeDiff;
    }

    const verDiff = (b.VERSION_NO ?? 0) - (a.VERSION_NO ?? 0);
    if (verDiff !== 0) {
        return verDiff;
    }

    return (b.ID ?? 0) - (a.ID ?? 0);
}

/**
 * Picks the highest-priority effective plan from candidates (Snapshot -> FYR > MYR > OB -> Version -> ID).
 */
export function selectEffectivePlan(
    plans: BudgetPlan[],
    preferredCycleType?: BudgetCycleType,
): BudgetPlan | null {
    const filtered = preferredCycleType
        ? plans.filter(
              (p) =>
                  (p.cycle?.CYCLE_TYPE ?? p.CYCLE_TYPE) === preferredCycleType,
          )
        : plans;

    if (!filtered.length) {
        return null;
    }

    return [...filtered].sort(comparePlanPriority)[0];
}

/**
 * Picks the highest-priority effective plan for each (FISCAL_YEAR, COST_CENTER_ID) group.
 */
export function selectEffectivePlansPerFyAndCc(
    plans: BudgetPlan[],
    preferredCycleType?: BudgetCycleType,
): BudgetPlan[] {
    const grouped = new Map<string, BudgetPlan[]>();
    for (const plan of plans) {
        const type = plan.cycle?.CYCLE_TYPE ?? plan.CYCLE_TYPE;
        if (preferredCycleType && type !== preferredCycleType) {
            continue;
        }
        const key = `${plan.FISCAL_YEAR}:${plan.COST_CENTER_ID}`;
        const list = grouped.get(key) ?? [];
        list.push(plan);
        grouped.set(key, list);
    }

    const result: BudgetPlan[] = [];
    for (const candidates of grouped.values()) {
        const winner = selectEffectivePlan(candidates);
        if (winner) {
            result.push(winner);
        }
    }
    return result;
}
