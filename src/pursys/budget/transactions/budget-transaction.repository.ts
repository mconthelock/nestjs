import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { BudgetLine } from 'src/common/Entities/pursys/table/BUDGET_LINES.entity';
import {
    BudgetRefDocType,
    BudgetTransaction,
    BudgetTxType,
} from 'src/common/Entities/pursys/table/BUDGET_TRANSACTIONS.entity';
import { roundThb } from '../plans/budget-payment-calculator.service';
import { ListBudgetTransactionsQueryDto } from './dto/list-budget-transactions-query.dto';

@Injectable()
export class BudgetTransactionRepository extends BaseRepository {
    constructor(@InjectDataSource('mitsuConnection') ds: DataSource) {
        super(ds);
    }

    async findBudgetLineWithPlanAndCategory(
        budgetLineId: number,
    ): Promise<BudgetLine | null> {
        return this.getRepository(BudgetLine).findOne({
            where: { ID: budgetLineId },
            relations: ['plan', 'plan.cycle', 'category'],
        });
    }

    async sumOpenCommitment(params: {
        budgetLineId: number;
        refDocType: BudgetRefDocType;
        refDocNo: string;
        refLineNo?: number | null;
    }): Promise<number> {
        const qb = this.getRepository(BudgetTransaction)
            .createQueryBuilder('tx')
            .select('COALESCE(SUM(tx.AMOUNT_THB), 0)', 'OPEN_COMMITMENT')
            .where('tx.BUDGET_LINE_ID = :budgetLineId', {
                budgetLineId: params.budgetLineId,
            })
            .andWhere('tx.TX_TYPE = :txType', {
                txType: BudgetTxType.COMMITMENT,
            })
            .andWhere('tx.REF_DOC_TYPE = :refDocType', {
                refDocType: params.refDocType,
            })
            .andWhere('tx.REF_DOC_NO = :refDocNo', {
                refDocNo: params.refDocNo,
            });

        if (params.refLineNo !== undefined && params.refLineNo !== null) {
            qb.andWhere('tx.REF_LINE_NO = :refLineNo', {
                refLineNo: params.refLineNo,
            });
        } else if (params.refLineNo === null) {
            qb.andWhere('tx.REF_LINE_NO IS NULL');
        }

        const row = await qb.getRawOne<Record<string, unknown>>();
        return roundThb(
            Number(row?.OPEN_COMMITMENT ?? row?.open_commitment ?? 0),
        );
    }

    async saveTransaction(
        data: Partial<BudgetTransaction>,
    ): Promise<BudgetTransaction> {
        const repo = this.getRepository(BudgetTransaction);
        return repo.save(repo.create(data));
    }

    /**
     * Atomically inserts the ACTUAL transaction and optional COMMITMENT clearing row
     * within the active @UseTransaction('mitsuConnection') EntityManager.
     */
    async saveActualAndClearCommitment(
        actualData: Partial<BudgetTransaction>,
        clearingData: Partial<BudgetTransaction> | null,
    ): Promise<{
        actualTransaction: BudgetTransaction;
        clearingTransaction: BudgetTransaction | null;
    }> {
        const repo = this.getRepository(BudgetTransaction);
        const actualTransaction = await repo.save(repo.create(actualData));
        const clearingTransaction = clearingData
            ? await repo.save(repo.create(clearingData))
            : null;

        return { actualTransaction, clearingTransaction };
    }

    async findTransactions(
        query?: ListBudgetTransactionsQueryDto,
        scopedDeptId?: string | null,
    ): Promise<BudgetTransaction[]> {
        const qb = this.getRepository(BudgetTransaction)
            .createQueryBuilder('tx')
            .leftJoinAndSelect('tx.budgetLine', 'line')
            .leftJoinAndSelect('line.plan', 'plan')
            .leftJoinAndSelect('line.category', 'category')
            .orderBy('tx.TX_DATE', 'DESC')
            .addOrderBy('tx.ID', 'DESC');

        if (scopedDeptId) {
            qb.andWhere(
                '(plan.DEPT_ID = :scopedDeptId OR tx.CONSUMER_DEPT_ID = :scopedDeptId)',
                { scopedDeptId },
            );
        }

        if (query?.budgetLineId !== undefined) {
            qb.andWhere('tx.BUDGET_LINE_ID = :budgetLineId', {
                budgetLineId: query.budgetLineId,
            });
        }
        if (query?.planId !== undefined) {
            qb.andWhere('line.PLAN_ID = :planId', { planId: query.planId });
        }
        if (query?.fiscalYear !== undefined) {
            qb.andWhere('plan.FISCAL_YEAR = :fiscalYear', {
                fiscalYear: query.fiscalYear,
            });
        }
        if (query?.categoryId !== undefined) {
            qb.andWhere('line.CATEGORY_ID = :categoryId', {
                categoryId: query.categoryId,
            });
        }
        if (query?.txType) {
            qb.andWhere('tx.TX_TYPE = :txType', { txType: query.txType });
        }
        if (query?.refDocType) {
            qb.andWhere('tx.REF_DOC_TYPE = :refDocType', {
                refDocType: query.refDocType,
            });
        }
        if (query?.refDocNo?.trim()) {
            qb.andWhere('tx.REF_DOC_NO = :refDocNo', {
                refDocNo: query.refDocNo.trim(),
            });
        }
        if (query?.costCenterId?.trim()) {
            qb.andWhere(
                '(plan.COST_CENTER_ID = :costCenterId OR tx.CONSUMER_COST_CENTER_ID = :costCenterId)',
                { costCenterId: query.costCenterId.trim() },
            );
        }
        if (query?.consumerDivId?.trim()) {
            qb.andWhere('tx.CONSUMER_DIV_ID = :consumerDivId', {
                consumerDivId: query.consumerDivId.trim(),
            });
        }
        if (query?.consumerDeptId?.trim()) {
            qb.andWhere('tx.CONSUMER_DEPT_ID = :consumerDeptId', {
                consumerDeptId: query.consumerDeptId.trim(),
            });
        }
        if (query?.consumerCostCenterId?.trim()) {
            qb.andWhere('tx.CONSUMER_COST_CENTER_ID = :consumerCostCenterId', {
                consumerCostCenterId: query.consumerCostCenterId.trim(),
            });
        }
        if (query?.fromDate?.trim()) {
            qb.andWhere('tx.TX_DATE >= :fromDate', {
                fromDate: query.fromDate.trim(),
            });
        }
        if (query?.toDate?.trim()) {
            qb.andWhere('tx.TX_DATE <= :toDate', {
                toDate: query.toDate.trim(),
            });
        }
        if (query?.isOverBudgetWarn !== undefined) {
            qb.andWhere('tx.IS_OVER_BUDGET_WARN = :isOverBudgetWarn', {
                isOverBudgetWarn: query.isOverBudgetWarn ? 1 : 0,
            });
        }

        return qb.getMany();
    }
}
