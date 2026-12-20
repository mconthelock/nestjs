import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { BudgetCategory } from 'src/common/Entities/pursys/table/BUDGET_CATEGORIES.entity';
import { BudgetCycleType } from 'src/common/Entities/pursys/table/BUDGET_CYCLES.entity';
import { BudgetLine } from 'src/common/Entities/pursys/table/BUDGET_LINES.entity';
import { BudgetPlan } from 'src/common/Entities/pursys/table/BUDGET_PLANS.entity';
import {
    BudgetTransaction,
    BudgetTxType,
} from 'src/common/Entities/pursys/table/BUDGET_TRANSACTIONS.entity';
import { roundThb } from '../plans/budget-payment-calculator.service';

@Injectable()
export class BudgetControlRepository extends BaseRepository {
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

    async findCategoryById(categoryId: number): Promise<BudgetCategory | null> {
        return this.getRepository(BudgetCategory).findOne({
            where: { ID: categoryId },
        });
    }

    async findPlanById(planId: number): Promise<BudgetPlan | null> {
        return this.getRepository(BudgetPlan).findOne({
            where: { ID: planId },
            relations: ['cycle'],
        });
    }

    async findPlansForScope(
        fiscalYear: number,
        costCenterId: string,
        cycleType?: BudgetCycleType,
    ): Promise<BudgetPlan[]> {
        const qb = this.getRepository(BudgetPlan)
            .createQueryBuilder('plan')
            .leftJoinAndSelect('plan.cycle', 'cycle')
            .where('plan.FISCAL_YEAR = :fiscalYear', { fiscalYear })
            .andWhere('plan.COST_CENTER_ID = :costCenterId', { costCenterId });

        if (cycleType) {
            qb.andWhere('plan.CYCLE_TYPE = :cycleType', { cycleType });
        }

        return qb.getMany();
    }

    async sumYtdBudgetThb(params: {
        planId: number;
        categoryId: number;
        fiscalYear: number;
        txMonth: number;
    }): Promise<number> {
        const row = await this.getRepository(BudgetLine)
            .createQueryBuilder('line')
            .select('COALESCE(SUM(line.AMOUNT_THB), 0)', 'TOTAL_BUDGET')
            .where('line.PLAN_ID = :planId', { planId: params.planId })
            .andWhere('line.CATEGORY_ID = :categoryId', {
                categoryId: params.categoryId,
            })
            .andWhere('line.TARGET_YEAR = :fiscalYear', {
                fiscalYear: params.fiscalYear,
            })
            .andWhere('line.FISCAL_MONTH IS NOT NULL')
            .andWhere('line.FISCAL_MONTH >= 1')
            .andWhere('line.FISCAL_MONTH <= :txMonth', {
                txMonth: params.txMonth,
            })
            .getRawOne<Record<string, unknown>>();

        return roundThb(
            Number(row?.TOTAL_BUDGET ?? row?.total_budget ?? 0),
        );
    }

    async sumYtdTransactionsByType(params: {
        fiscalYear: number;
        costCenterId: string;
        categoryId: number;
        startDate: string;
        endDate: string;
    }): Promise<{ ytdCommitted: number; ytdActual: number }> {
        const rows = await this.getRepository(BudgetTransaction)
            .createQueryBuilder('tx')
            .innerJoin('tx.budgetLine', 'line')
            .innerJoin('line.plan', 'plan')
            .select('tx.TX_TYPE', 'TX_TYPE')
            .addSelect('COALESCE(SUM(tx.AMOUNT_THB), 0)', 'TOTAL_AMOUNT')
            .where('plan.FISCAL_YEAR = :fiscalYear', {
                fiscalYear: params.fiscalYear,
            })
            .andWhere('plan.COST_CENTER_ID = :costCenterId', {
                costCenterId: params.costCenterId,
            })
            .andWhere('line.CATEGORY_ID = :categoryId', {
                categoryId: params.categoryId,
            })
            .andWhere('tx.TX_DATE >= :startDate', {
                startDate: params.startDate,
            })
            .andWhere('tx.TX_DATE <= :endDate', { endDate: params.endDate })
            .groupBy('tx.TX_TYPE')
            .getRawMany<Record<string, unknown>>();

        let ytdCommitted = 0;
        let ytdActual = 0;

        for (const row of rows) {
            const txType = String(row.TX_TYPE ?? row.tx_type ?? '');
            const total = roundThb(
                Number(row.TOTAL_AMOUNT ?? row.total_amount ?? 0),
            );
            if (txType === BudgetTxType.COMMITMENT) {
                ytdCommitted = roundThb(ytdCommitted + total);
            } else if (txType === BudgetTxType.ACTUAL) {
                ytdActual = roundThb(ytdActual + total);
            }
        }

        return { ytdCommitted, ytdActual };
    }
}
