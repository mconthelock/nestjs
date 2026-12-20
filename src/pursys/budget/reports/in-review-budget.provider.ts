import { Injectable } from '@nestjs/common';
import { BudgetCycleType } from 'src/common/Entities/pursys/table/BUDGET_CYCLES.entity';

export const IN_REVIEW_BUDGET_PROVIDER = 'IN_REVIEW_BUDGET_PROVIDER';

export const PENDING_APPROVAL_LABEL = '[Pending Approval]';
export const APPROVED_STATUS_LABEL = 'Approved';

export interface InReviewBudgetQuery {
    fiscalYear?: number;
    cycleType?: BudgetCycleType;
    divId?: string;
    deptId?: string;
    costCenterId?: string;
    categoryIds?: number[];
}

export interface InReviewBudgetPaymentPlanData {
    paymentFiscalYear: number;
    paymentFiscalMonth: number;
    paymentAmountThb: number;
    isManualOverride: boolean;
}

export interface InReviewBudgetLineData {
    categoryId: number;
    targetYear: number;
    fiscalMonth: number | null;
    amountThb: number;
    paymentOffsetMonths: number;
    referenceTotalThb?: number | null;
    paymentPlans?: InReviewBudgetPaymentPlanData[];
}

export interface InReviewBudgetPlanData {
    formKey?: {
        nfrmno: number;
        vorgno: string;
        cyear: string;
        cyear2: string;
        nrunno: number;
    };
    status?: string;
    isPendingApproval?: boolean;
    statusLabel?: string;
    fiscalYear: number;
    cycleType: BudgetCycleType;
    divId: string | null;
    deptId: string | null;
    costCenterId: string;
    versionNo?: number;
    lines: InReviewBudgetLineData[];
}

export interface InReviewBudgetProvider {
    getInReviewPlans(
        query?: InReviewBudgetQuery,
    ): Promise<InReviewBudgetPlanData[]>;
}

/**
 * Default Phase 5 provider returning no in-review plans.
 * Phase 6 binds this token to query WEBFORM.IEBGP_* where STATUS = 'IN_REVIEW'.
 */
@Injectable()
export class DefaultInReviewBudgetProvider implements InReviewBudgetProvider {
    async getInReviewPlans(
        _query?: InReviewBudgetQuery,
    ): Promise<InReviewBudgetPlanData[]> {
        return [];
    }
}
