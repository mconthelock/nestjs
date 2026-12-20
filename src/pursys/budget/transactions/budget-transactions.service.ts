import {
    BadRequestException,
    ForbiddenException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import { BudgetCategoryScope } from 'src/common/Entities/pursys/table/BUDGET_CATEGORIES.entity';
import { BudgetLine } from 'src/common/Entities/pursys/table/BUDGET_LINES.entity';
import {
    BudgetRefDocType,
    BudgetTransaction,
    BudgetTxType,
} from 'src/common/Entities/pursys/table/BUDGET_TRANSACTIONS.entity';
import { BudgetActor } from '../common/budget-rbac';
import {
    calendarDateToFiscalPeriod,
    convertToThb,
    parseIsoDateParts,
} from '../common/budget-fiscal.util';
import {
    BudgetControlService,
    YtdControlCheckResult,
} from '../control/budget-control.service';
import { roundThb } from '../plans/budget-payment-calculator.service';
import { BudgetTransactionRepository } from './budget-transaction.repository';
import { ActualBudgetTransactionDto } from './dto/actual-budget-transaction.dto';
import { CommitBudgetTransactionDto } from './dto/commit-budget-transaction.dto';
import { ListBudgetTransactionsQueryDto } from './dto/list-budget-transactions-query.dto';
import { ReleaseBudgetTransactionDto } from './dto/release-budget-transaction.dto';

export interface CommitTransactionResult {
    transaction: BudgetTransaction;
    ytdControl: YtdControlCheckResult;
}

export interface ReleaseTransactionResult {
    transaction: BudgetTransaction;
    releasedAmountThb: number;
    remainingCommitmentThb: number;
}

export interface ActualTransactionResult {
    actualTransaction: BudgetTransaction;
    clearingTransaction: BudgetTransaction | null;
    clearedCommitmentThb: number;
    ytdControl: YtdControlCheckResult;
}

@Injectable()
export class BudgetTransactionsService {
    constructor(
        private readonly txRepo: BudgetTransactionRepository,
        private readonly controlService: BudgetControlService,
    ) {}

    async listTransactions(
        query: ListBudgetTransactionsQueryDto | undefined,
        actor: BudgetActor,
    ): Promise<BudgetTransaction[]> {
        if (!actor.isAccounting && !actor.isManagement) {
            if (!actor.deptId) {
                return [];
            }
            if (
                query?.consumerDeptId?.trim() &&
                query.consumerDeptId.trim() !== actor.deptId
            ) {
                throw new ForbiddenException(
                    `Department users can only query transactions for their own department (${actor.deptId})`,
                );
            }
            return this.txRepo.findTransactions(query, actor.deptId);
        }

        return this.txRepo.findTransactions(query);
    }

    async commit(
        dto: CommitBudgetTransactionDto,
        actor: BudgetActor,
    ): Promise<CommitTransactionResult> {
        const line = await this.loadAndValidateLine(dto.BUDGET_LINE_ID);
        const txDate = this.normalizeIsoDate(dto.TX_DATE);
        const consumer = this.resolveConsumerOrg(line, dto, actor);

        const fx = convertToThb({
            origAmount: dto.ORIG_AMOUNT,
            amountThb: dto.AMOUNT_THB,
            origCurrency: dto.ORIG_CURRENCY,
            exchangeRate: dto.EXCHANGE_RATE,
        });
        if (fx.amountThb <= 0) {
            throw new BadRequestException(
                'Commitment amount in THB must be greater than 0',
            );
        }

        const { fiscalYear, fiscalMonth } = calendarDateToFiscalPeriod(txDate);
        const ytdControl = await this.controlService.checkYtd({
            budgetLineId: line.ID,
            fiscalYear,
            txMonth: fiscalMonth,
            amountThb: fx.amountThb,
        });

        const transaction = await this.txRepo.saveTransaction({
            BUDGET_LINE_ID: line.ID,
            REF_DOC_TYPE: dto.REF_DOC_TYPE,
            REF_DOC_NO: dto.REF_DOC_NO.trim(),
            REF_LINE_NO: dto.REF_LINE_NO ?? null,
            TX_TYPE: BudgetTxType.COMMITMENT,
            AMOUNT_THB: fx.amountThb,
            ORIG_CURRENCY: fx.origCurrency,
            ORIG_AMOUNT: fx.origAmount,
            EXCHANGE_RATE: fx.exchangeRate,
            CONSUMER_DIV_ID: consumer.divId,
            CONSUMER_DEPT_ID: consumer.deptId,
            CONSUMER_COST_CENTER_ID: consumer.costCenterId,
            IS_OVER_BUDGET_WARN: ytdControl.isOverBudget,
            TX_DATE: txDate,
            CREATED_BY: dto.CREATED_BY?.trim() || actor.userId,
        });

        return {
            transaction,
            ytdControl,
        };
    }

    async release(
        dto: ReleaseBudgetTransactionDto,
        actor: BudgetActor,
    ): Promise<ReleaseTransactionResult> {
        const line = await this.loadAndValidateLine(dto.BUDGET_LINE_ID);
        const txDate = this.normalizeIsoDate(dto.TX_DATE);
        const consumer = this.resolveConsumerOrg(line, dto, actor);
        const refDocNo = dto.REF_DOC_NO.trim();

        const openCommitment = await this.txRepo.sumOpenCommitment({
            budgetLineId: line.ID,
            refDocType: dto.REF_DOC_TYPE,
            refDocNo,
            refLineNo: dto.REF_LINE_NO,
        });

        if (openCommitment <= 0) {
            throw new BadRequestException(
                `No open commitment found for ${dto.REF_DOC_TYPE} '${refDocNo}' on budget line #${line.ID}`,
            );
        }

        let fx: {
            origCurrency: string;
            origAmount: number;
            exchangeRate: number;
            amountThb: number;
        };

        if (
            dto.RELEASE_FULL &&
            dto.ORIG_AMOUNT === undefined &&
            dto.AMOUNT_THB === undefined
        ) {
            const requestedCurrency =
                (dto.ORIG_CURRENCY ?? 'THB').trim().toUpperCase() || 'THB';
            if (requestedCurrency !== 'THB') {
                throw new BadRequestException(
                    `RELEASE_FULL without ORIG_AMOUNT releases the THB commitment balance and cannot use foreign currency '${requestedCurrency}'`,
                );
            }
            fx = {
                origCurrency: 'THB',
                origAmount: openCommitment,
                exchangeRate: 1,
                amountThb: openCommitment,
            };
        } else {
            fx = convertToThb({
                origAmount: dto.ORIG_AMOUNT,
                amountThb: dto.AMOUNT_THB,
                origCurrency: dto.ORIG_CURRENCY,
                exchangeRate: dto.EXCHANGE_RATE,
            });
        }

        if (fx.amountThb <= 0) {
            throw new BadRequestException(
                'Release amount in THB must be greater than 0',
            );
        }

        if (fx.amountThb - openCommitment > 0.01) {
            throw new BadRequestException(
                `Release amount (${fx.amountThb.toFixed(2)} THB) exceeds open commitment (${openCommitment.toFixed(2)} THB)`,
            );
        }

        const releaseAmountThb = roundThb(
            Math.min(fx.amountThb, openCommitment),
        );
        const releaseOrigAmount = roundThb(-Math.abs(fx.origAmount));

        const transaction = await this.txRepo.saveTransaction({
            BUDGET_LINE_ID: line.ID,
            REF_DOC_TYPE: dto.REF_DOC_TYPE,
            REF_DOC_NO: refDocNo,
            REF_LINE_NO: dto.REF_LINE_NO ?? null,
            TX_TYPE: BudgetTxType.COMMITMENT,
            AMOUNT_THB: -releaseAmountThb,
            ORIG_CURRENCY: fx.origCurrency,
            ORIG_AMOUNT: releaseOrigAmount,
            EXCHANGE_RATE: fx.exchangeRate,
            CONSUMER_DIV_ID: consumer.divId,
            CONSUMER_DEPT_ID: consumer.deptId,
            CONSUMER_COST_CENTER_ID: consumer.costCenterId,
            IS_OVER_BUDGET_WARN: false,
            TX_DATE: txDate,
            CREATED_BY: dto.CREATED_BY?.trim() || actor.userId,
        });

        return {
            transaction,
            releasedAmountThb: releaseAmountThb,
            remainingCommitmentThb: roundThb(openCommitment - releaseAmountThb),
        };
    }

    async actual(
        dto: ActualBudgetTransactionDto,
        actor: BudgetActor,
    ): Promise<ActualTransactionResult> {
        const line = await this.loadAndValidateLine(dto.BUDGET_LINE_ID);
        const txDate = this.normalizeIsoDate(dto.TX_DATE);
        const consumer = this.resolveConsumerOrg(line, dto, actor);

        const fx = convertToThb({
            origAmount: dto.ORIG_AMOUNT,
            amountThb: dto.AMOUNT_THB,
            origCurrency: dto.ORIG_CURRENCY,
            exchangeRate: dto.EXCHANGE_RATE,
        });
        if (fx.amountThb <= 0) {
            throw new BadRequestException(
                'Actual amount in THB must be greater than 0',
            );
        }

        const clearSpec = await this.resolveCommitmentClearing({
            dto,
            actualLine: line,
            actualConsumer: consumer,
            actualAmountThb: fx.amountThb,
            actor,
        });

        const { fiscalYear, fiscalMonth } = calendarDateToFiscalPeriod(txDate);
        const sameLineCleared =
            clearSpec && clearSpec.budgetLineId === line.ID
                ? clearSpec.clearAmountThb
                : 0;
        const netImpactThb = Math.max(
            0,
            roundThb(fx.amountThb - sameLineCleared),
        );

        const ytdControl = await this.controlService.checkYtd({
            budgetLineId: line.ID,
            fiscalYear,
            txMonth: fiscalMonth,
            amountThb: netImpactThb,
        });

        const createdBy = dto.CREATED_BY?.trim() || actor.userId;

        const actualData: Partial<BudgetTransaction> = {
            BUDGET_LINE_ID: line.ID,
            REF_DOC_TYPE: dto.REF_DOC_TYPE,
            REF_DOC_NO: dto.REF_DOC_NO.trim(),
            REF_LINE_NO: dto.REF_LINE_NO ?? null,
            TX_TYPE: BudgetTxType.ACTUAL,
            AMOUNT_THB: fx.amountThb,
            ORIG_CURRENCY: fx.origCurrency,
            ORIG_AMOUNT: fx.origAmount,
            EXCHANGE_RATE: fx.exchangeRate,
            CONSUMER_DIV_ID: consumer.divId,
            CONSUMER_DEPT_ID: consumer.deptId,
            CONSUMER_COST_CENTER_ID: consumer.costCenterId,
            IS_OVER_BUDGET_WARN: ytdControl.isOverBudget,
            TX_DATE: txDate,
            CREATED_BY: createdBy,
        };

        const clearingData: Partial<BudgetTransaction> | null = clearSpec
            ? {
                  BUDGET_LINE_ID: clearSpec.budgetLineId,
                  REF_DOC_TYPE: clearSpec.refDocType,
                  REF_DOC_NO: clearSpec.refDocNo,
                  REF_LINE_NO: clearSpec.refLineNo,
                  TX_TYPE: BudgetTxType.COMMITMENT,
                  AMOUNT_THB: -clearSpec.clearAmountThb,
                  ORIG_CURRENCY: 'THB',
                  ORIG_AMOUNT: -clearSpec.clearAmountThb,
                  EXCHANGE_RATE: 1,
                  CONSUMER_DIV_ID: clearSpec.consumer.divId,
                  CONSUMER_DEPT_ID: clearSpec.consumer.deptId,
                  CONSUMER_COST_CENTER_ID: clearSpec.consumer.costCenterId,
                  IS_OVER_BUDGET_WARN: false,
                  TX_DATE: txDate,
                  CREATED_BY: createdBy,
              }
            : null;

        const { actualTransaction, clearingTransaction } =
            await this.txRepo.saveActualAndClearCommitment(
                actualData,
                clearingData,
            );

        return {
            actualTransaction,
            clearingTransaction,
            clearedCommitmentThb: clearSpec?.clearAmountThb ?? 0,
            ytdControl,
        };
    }

    // ─── Helpers ───────────────────────────────────────────────────────────────

    private async loadAndValidateLine(
        budgetLineId: number,
    ): Promise<BudgetLine> {
        const line =
            await this.txRepo.findBudgetLineWithPlanAndCategory(budgetLineId);
        if (!line) {
            throw new NotFoundException(
                `Budget line #${budgetLineId} not found`,
            );
        }
        return line;
    }

    private normalizeIsoDate(rawDate: string): string {
        parseIsoDateParts(rawDate);
        return rawDate.trim();
    }

    private resolveConsumerOrg(
        line: BudgetLine,
        dto: {
            CONSUMER_DIV_ID?: string | null;
            CONSUMER_DEPT_ID?: string | null;
            CONSUMER_COST_CENTER_ID?: string | null;
        },
        actor: BudgetActor,
    ): {
        divId: string | null;
        deptId: string | null;
        costCenterId: string;
    } {
        const isSharedPool =
            line.category?.SCOPE === BudgetCategoryScope.SHARED_POOL;

        const rawDiv = dto.CONSUMER_DIV_ID?.trim() || null;
        const rawDept = dto.CONSUMER_DEPT_ID?.trim() || null;
        const rawCc = dto.CONSUMER_COST_CENTER_ID?.trim() || null;

        const isScopedDeptActor = !actor.isAccounting && !actor.isManagement;

        if (isSharedPool) {
            if (!rawDiv || !rawDept || !rawCc) {
                throw new BadRequestException(
                    'CONSUMER_DIV_ID, CONSUMER_DEPT_ID, and CONSUMER_COST_CENTER_ID are mandatory for SHARED_POOL transactions',
                );
            }
            if (isScopedDeptActor && (!actor.deptId || rawDept !== actor.deptId)) {
                throw new ForbiddenException(
                    `Department users can only record SHARED_POOL consumption for their own department (${actor.deptId ?? 'unassigned'})`,
                );
            }
            return {
                divId: rawDiv,
                deptId: rawDept,
                costCenterId: rawCc,
            };
        }

        const planDeptId = line.plan?.DEPT_ID ?? null;
        if (
            isScopedDeptActor &&
            (!actor.deptId || planDeptId !== actor.deptId)
        ) {
            throw new ForbiddenException(
                `Department users can only record transactions against their own department budget lines (${actor.deptId ?? 'unassigned'})`,
            );
        }

        const costCenterId = rawCc || line.plan?.COST_CENTER_ID || '';
        if (!costCenterId) {
            throw new BadRequestException(
                'CONSUMER_COST_CENTER_ID could not be resolved',
            );
        }

        return {
            divId: rawDiv ?? line.plan?.DIV_ID ?? null,
            deptId: rawDept ?? planDeptId,
            costCenterId,
        };
    }

    private async resolveCommitmentClearing(params: {
        dto: ActualBudgetTransactionDto;
        actualLine: BudgetLine;
        actualConsumer: {
            divId: string | null;
            deptId: string | null;
            costCenterId: string;
        };
        actualAmountThb: number;
        actor: BudgetActor;
    }): Promise<{
        budgetLineId: number;
        refDocType: BudgetRefDocType;
        refDocNo: string;
        refLineNo: number | null;
        clearAmountThb: number;
        consumer: {
            divId: string | null;
            deptId: string | null;
            costCenterId: string;
        };
    } | null> {
        const { dto, actualLine, actualConsumer, actualAmountThb, actor } =
            params;
        const hasClearType = dto.CLEAR_REF_DOC_TYPE !== undefined;
        const hasClearNo = Boolean(dto.CLEAR_REF_DOC_NO?.trim());

        if (hasClearType !== hasClearNo) {
            throw new BadRequestException(
                'CLEAR_REF_DOC_TYPE and CLEAR_REF_DOC_NO must both be provided together',
            );
        }

        const isExplicitClear = hasClearType && hasClearNo;
        const targetBudgetLineId = dto.CLEAR_BUDGET_LINE_ID ?? actualLine.ID;

        let consumer = actualConsumer;
        if (targetBudgetLineId !== actualLine.ID) {
            const clearLine = await this.loadAndValidateLine(targetBudgetLineId);
            consumer = this.resolveConsumerOrg(clearLine, dto, actor);
        }

        const refDocType = isExplicitClear
            ? dto.CLEAR_REF_DOC_TYPE!
            : dto.REF_DOC_TYPE;
        const refDocNo = isExplicitClear
            ? dto.CLEAR_REF_DOC_NO!.trim()
            : dto.REF_DOC_NO.trim();
        const refLineNo = isExplicitClear
            ? dto.CLEAR_REF_LINE_NO
            : dto.REF_LINE_NO;

        const openCommitment = await this.txRepo.sumOpenCommitment({
            budgetLineId: targetBudgetLineId,
            refDocType,
            refDocNo,
            refLineNo,
        });

        if (openCommitment <= 0) {
            if (isExplicitClear) {
                throw new BadRequestException(
                    `No open commitment found to clear for ${refDocType} '${refDocNo}' on budget line #${targetBudgetLineId}`,
                );
            }
            return null;
        }

        let clearAmountThb: number;
        if (dto.CLEAR_AMOUNT_THB !== undefined) {
            const requestedClear = roundThb(Number(dto.CLEAR_AMOUNT_THB));
            if (requestedClear <= 0) {
                throw new BadRequestException(
                    'CLEAR_AMOUNT_THB must be greater than 0',
                );
            }
            if (requestedClear - openCommitment > 0.01) {
                throw new BadRequestException(
                    `CLEAR_AMOUNT_THB (${requestedClear.toFixed(2)}) exceeds open commitment (${openCommitment.toFixed(2)})`,
                );
            }
            clearAmountThb = roundThb(Math.min(requestedClear, openCommitment));
        } else if (dto.CLEAR_FULL_COMMITMENT) {
            clearAmountThb = openCommitment;
        } else {
            clearAmountThb = roundThb(
                Math.min(actualAmountThb, openCommitment),
            );
        }

        return {
            budgetLineId: targetBudgetLineId,
            refDocType,
            refDocNo,
            refLineNo: refLineNo ?? null,
            clearAmountThb,
            consumer,
        };
    }
}
