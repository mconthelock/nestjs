import {
    BadRequestException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import { BudgetCycleType } from 'src/common/Entities/pursys/table/BUDGET_CYCLES.entity';
import { BudgetPlan } from 'src/common/Entities/pursys/table/BUDGET_PLANS.entity';
import {
    calendarDateToFiscalPeriod,
    convertToThb,
    fiscalPeriodToDateRange,
    selectEffectivePlan,
} from '../common/budget-fiscal.util';
import { roundThb } from '../plans/budget-payment-calculator.service';
import { BudgetControlRepository } from './budget-control.repository';
import { CheckYtdBudgetDto } from './dto/check-ytd-budget.dto';

export interface YtdControlCheckResult {
    fiscalYear: number;
    txMonth: number;
    costCenterId: string;
    categoryId: number;
    planId: number | null;
    cycleType: BudgetCycleType | null;
    requestedAmountThb: number;
    ytdBudget: number;
    ytdCommitted: number;
    ytdActual: number;
    ytdAvailable: number;
    projectedAvailableAfterTx: number;
    isOverBudget: boolean;
    warningMessage: string | null;
}

@Injectable()
export class BudgetControlService {
    constructor(private readonly controlRepo: BudgetControlRepository) {}

    /**
     * Evaluates YTD budget availability (Apr..txMonth):
     *   ytdAvailable = ytdBudget - ytdCommitted - ytdActual
     * Soft control only: returns warning metadata and never throws/hard-blocks on over-budget.
     */
    async checkYtd(dto: CheckYtdBudgetDto): Promise<YtdControlCheckResult> {
        const {
            fiscalYear,
            txMonth,
            costCenterId,
            categoryId,
            resolvedPlan,
        } = await this.resolveScope(dto);

        const requestedAmountThb = this.resolveRequestedAmountThb(dto);
        const { startDate, endDate } = fiscalPeriodToDateRange(
            fiscalYear,
            txMonth,
        );

        const ytdBudget = resolvedPlan
            ? await this.controlRepo.sumYtdBudgetThb({
                  planId: resolvedPlan.ID,
                  categoryId,
                  fiscalYear,
                  txMonth,
              })
            : 0;

        const { ytdCommitted, ytdActual } =
            await this.controlRepo.sumYtdTransactionsByType({
                fiscalYear,
                costCenterId,
                categoryId,
                startDate,
                endDate,
            });

        const ytdAvailable = roundThb(ytdBudget - ytdCommitted - ytdActual);
        const projectedAvailableAfterTx = roundThb(
            ytdAvailable - requestedAmountThb,
        );
        const isOverBudget =
            requestedAmountThb > 0
                ? projectedAvailableAfterTx < 0
                : ytdAvailable < 0;

        const warningMessage = isOverBudget
            ? this.buildWarningMessage({
                  fiscalYear,
                  txMonth,
                  ytdBudget,
                  ytdCommitted,
                  ytdActual,
                  ytdAvailable,
                  requestedAmountThb,
                  projectedAvailableAfterTx,
              })
            : null;

        return {
            fiscalYear,
            txMonth,
            costCenterId,
            categoryId,
            planId: resolvedPlan?.ID ?? null,
            cycleType:
                resolvedPlan?.cycle?.CYCLE_TYPE ??
                resolvedPlan?.CYCLE_TYPE ??
                null,
            requestedAmountThb,
            ytdBudget,
            ytdCommitted,
            ytdActual,
            ytdAvailable,
            projectedAvailableAfterTx,
            isOverBudget,
            warningMessage,
        };
    }

    private async resolveScope(dto: CheckYtdBudgetDto): Promise<{
        fiscalYear: number;
        txMonth: number;
        costCenterId: string;
        categoryId: number;
        resolvedPlan: BudgetPlan | null;
    }> {
        const parsedDate = dto.txDate?.trim()
            ? calendarDateToFiscalPeriod(dto.txDate.trim())
            : null;

        if (dto.budgetLineId !== undefined) {
            const line =
                await this.controlRepo.findBudgetLineWithPlanAndCategory(
                    dto.budgetLineId,
                );
            if (!line) {
                throw new NotFoundException(
                    `Budget line #${dto.budgetLineId} not found`,
                );
            }

            const fiscalYear =
                dto.fiscalYear ??
                parsedDate?.fiscalYear ??
                line.plan?.FISCAL_YEAR ??
                line.TARGET_YEAR;
            const txMonth =
                dto.txMonth ??
                parsedDate?.fiscalMonth ??
                line.FISCAL_MONTH ??
                null;
            if (!txMonth || txMonth < 1 || txMonth > 12) {
                throw new BadRequestException(
                    'txMonth (1..12) or txDate is required when budget line has no fiscal month',
                );
            }

            const costCenterId =
                dto.costCenterId?.trim() || line.plan?.COST_CENTER_ID || '';
            if (!costCenterId) {
                throw new BadRequestException(
                    'costCenterId could not be resolved from budget line',
                );
            }

            const categoryId = dto.categoryId ?? line.CATEGORY_ID;
            let resolvedPlan = line.plan ?? null;
            if (dto.planId !== undefined) {
                resolvedPlan = await this.controlRepo.findPlanById(dto.planId);
                if (!resolvedPlan) {
                    throw new NotFoundException(
                        `Budget plan #${dto.planId} not found`,
                    );
                }
            } else if (dto.cycleType) {
                const plans = await this.controlRepo.findPlansForScope(
                    fiscalYear,
                    costCenterId,
                    dto.cycleType,
                );
                resolvedPlan = selectEffectivePlan(plans, dto.cycleType);
            }

            return {
                fiscalYear,
                txMonth,
                costCenterId,
                categoryId,
                resolvedPlan,
            };
        }

        const fiscalYear = dto.fiscalYear ?? parsedDate?.fiscalYear ?? null;
        const txMonth = dto.txMonth ?? parsedDate?.fiscalMonth ?? null;
        const costCenterId = dto.costCenterId?.trim() || '';
        const categoryId = dto.categoryId ?? null;

        if (!fiscalYear) {
            throw new BadRequestException(
                'fiscalYear (or txDate / budgetLineId) is required',
            );
        }
        if (!txMonth || txMonth < 1 || txMonth > 12) {
            throw new BadRequestException(
                'txMonth (1..12) or txDate is required',
            );
        }
        if (!categoryId) {
            throw new BadRequestException(
                'categoryId (or budgetLineId) is required',
            );
        }

        const category = await this.controlRepo.findCategoryById(categoryId);
        if (!category) {
            throw new NotFoundException(
                `Budget category #${categoryId} not found`,
            );
        }

        let resolvedPlan: BudgetPlan | null = null;
        if (dto.planId !== undefined) {
            resolvedPlan = await this.controlRepo.findPlanById(dto.planId);
            if (!resolvedPlan) {
                throw new NotFoundException(
                    `Budget plan #${dto.planId} not found`,
                );
            }
        }

        const resolvedCostCenterId =
            costCenterId || resolvedPlan?.COST_CENTER_ID || '';
        if (!resolvedCostCenterId) {
            throw new BadRequestException(
                'costCenterId (or budgetLineId / planId) is required',
            );
        }

        if (!resolvedPlan) {
            const plans = await this.controlRepo.findPlansForScope(
                fiscalYear,
                resolvedCostCenterId,
                dto.cycleType,
            );
            resolvedPlan = selectEffectivePlan(plans, dto.cycleType);
        }

        return {
            fiscalYear,
            txMonth,
            costCenterId: resolvedCostCenterId,
            categoryId,
            resolvedPlan,
        };
    }

    private resolveRequestedAmountThb(dto: CheckYtdBudgetDto): number {
        if (dto.amountThb === undefined && dto.origAmount === undefined) {
            return 0;
        }
        return convertToThb({
            amountThb: dto.amountThb,
            origAmount: dto.origAmount,
            origCurrency: dto.origCurrency,
            exchangeRate: dto.exchangeRate,
        }).amountThb;
    }

    private buildWarningMessage(params: {
        fiscalYear: number;
        txMonth: number;
        ytdBudget: number;
        ytdCommitted: number;
        ytdActual: number;
        ytdAvailable: number;
        requestedAmountThb: number;
        projectedAvailableAfterTx: number;
    }): string {
        const shortfall = roundThb(
            Math.abs(
                params.requestedAmountThb > 0
                    ? params.projectedAvailableAfterTx
                    : params.ytdAvailable,
            ),
        );
        return (
            `YTD budget warning (FY${params.fiscalYear}, M1..M${params.txMonth}): ` +
            `over budget by ${shortfall.toFixed(2)} THB ` +
            `(Budget YTD: ${params.ytdBudget.toFixed(2)}, ` +
            `Committed: ${params.ytdCommitted.toFixed(2)}, ` +
            `Actual: ${params.ytdActual.toFixed(2)}, ` +
            `Available: ${params.ytdAvailable.toFixed(2)}, ` +
            `Requested: ${params.requestedAmountThb.toFixed(2)} THB). ` +
            `Soft control only — transaction is not blocked.`
        );
    }
}
