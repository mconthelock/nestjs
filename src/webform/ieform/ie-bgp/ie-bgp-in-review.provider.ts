import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { BaseRepository } from 'src/common/repositories/base-repository';
import {
    IEBGP_FORM,
    IeBgpFormStatus,
} from 'src/common/Entities/webform/table/IEBGP_FORM.entity';
import {
    InReviewBudgetPlanData,
    InReviewBudgetProvider,
    InReviewBudgetQuery,
    PENDING_APPROVAL_LABEL,
} from 'src/pursys/budget/reports/in-review-budget.provider';

/**
 * Phase 6 implementation of InReviewBudgetProvider.
 * Reads WEBFORM.IEBGP_* records strictly where STATUS = 'IN_REVIEW'
 * (excluding DRAFT, REJECTED, and APPROVED), tagging rows as [Pending Approval].
 */
@Injectable()
export class IeBgpInReviewBudgetProvider
    extends BaseRepository
    implements InReviewBudgetProvider
{
    constructor(@InjectDataSource('mitsuConnection') ds: DataSource) {
        super(ds);
    }

    async getInReviewPlans(
        query?: InReviewBudgetQuery,
    ): Promise<InReviewBudgetPlanData[]> {
        const qb = this.getRepository(IEBGP_FORM)
            .createQueryBuilder('form')
            .leftJoinAndSelect('form.details', 'detail')
            .leftJoinAndSelect('detail.paymentPlans', 'paymentPlan')
            .where('form.STATUS = :status', {
                status: IeBgpFormStatus.IN_REVIEW,
            })
            .orderBy('form.FISCAL_YEAR', 'ASC')
            .addOrderBy('form.NRUNNO', 'DESC');

        if (query?.fiscalYear !== undefined) {
            qb.andWhere('form.FISCAL_YEAR = :fiscalYear', {
                fiscalYear: query.fiscalYear,
            });
        }
        if (query?.cycleType) {
            qb.andWhere('form.CYCLE_TYPE = :cycleType', {
                cycleType: query.cycleType,
            });
        }
        if (query?.divId?.trim()) {
            qb.andWhere('form.DIV_ID = :divId', {
                divId: query.divId.trim(),
            });
        }
        if (query?.deptId?.trim()) {
            qb.andWhere('form.DEPT_ID = :deptId', {
                deptId: query.deptId.trim(),
            });
        }
        if (query?.costCenterId?.trim()) {
            qb.andWhere('form.COST_CENTER_ID = :costCenterId', {
                costCenterId: query.costCenterId.trim(),
            });
        }

        const forms = await qb.getMany();
        const categoryFilter =
            query?.categoryIds && query.categoryIds.length > 0
                ? new Set(query.categoryIds)
                : null;

        return forms
            .filter((form) => form.STATUS === IeBgpFormStatus.IN_REVIEW)
            .map((form) => {
                const details = (form.details ?? []).filter(
                    (detail) =>
                        !categoryFilter || categoryFilter.has(detail.CATEGORY_ID),
                );

                return {
                    formKey: {
                        nfrmno: form.NFRMNO,
                        vorgno: form.VORGNO,
                        cyear: form.CYEAR,
                        cyear2: form.CYEAR2,
                        nrunno: form.NRUNNO,
                    },
                    status: IeBgpFormStatus.IN_REVIEW,
                    isPendingApproval: true,
                    statusLabel: PENDING_APPROVAL_LABEL,
                    fiscalYear: form.FISCAL_YEAR,
                    cycleType: form.CYCLE_TYPE,
                    divId: form.DIV_ID ?? null,
                    deptId: form.DEPT_ID ?? null,
                    costCenterId: form.COST_CENTER_ID,
                    lines: details.map((detail) => ({
                        categoryId: detail.CATEGORY_ID,
                        targetYear: detail.TARGET_YEAR,
                        fiscalMonth: detail.FISCAL_MONTH ?? null,
                        amountThb: Number(detail.BUDGET_AMOUNT_THB ?? 0),
                        paymentOffsetMonths: Number(
                            detail.PAYMENT_OFFSET_MONTHS ?? 0,
                        ),
                        referenceTotalThb:
                            detail.REFERENCE_TOTAL_THB !== null &&
                            detail.REFERENCE_TOTAL_THB !== undefined
                                ? Number(detail.REFERENCE_TOTAL_THB)
                                : null,
                        paymentPlans: (detail.paymentPlans ?? []).map((pp) => ({
                            paymentFiscalYear: pp.PAYMENT_FISCAL_YEAR,
                            paymentFiscalMonth: pp.PAYMENT_FISCAL_MONTH,
                            paymentAmountThb: Number(pp.PAYMENT_AMOUNT_THB ?? 0),
                            isManualOverride: Boolean(pp.IS_MANUAL_OVERRIDE),
                        })),
                    })),
                };
            });
    }
}
