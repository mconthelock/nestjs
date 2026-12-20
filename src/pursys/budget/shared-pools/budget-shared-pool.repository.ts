import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { BaseRepository } from 'src/common/repositories/base-repository';
import {
    BudgetCategory,
    BudgetCategoryScope,
} from 'src/common/Entities/pursys/table/BUDGET_CATEGORIES.entity';
import { BudgetCycleType } from 'src/common/Entities/pursys/table/BUDGET_CYCLES.entity';
import { BudgetLine } from 'src/common/Entities/pursys/table/BUDGET_LINES.entity';
import {
    BudgetTransaction,
    BudgetTxType,
} from 'src/common/Entities/pursys/table/BUDGET_TRANSACTIONS.entity';
import { roundThb } from '../plans/budget-payment-calculator.service';
import { SharedPoolsQueryDto } from './dto/shared-pools-query.dto';

export interface PoolConsumerRawAggregate {
    categoryId: number;
    consumerDivId: string | null;
    consumerDeptId: string | null;
    consumerCostCenterId: string;
    txType: BudgetTxType;
    totalAmountThb: number;
    txCount: number;
    lastTxDate: string | null;
}

@Injectable()
export class BudgetSharedPoolRepository extends BaseRepository {
    constructor(@InjectDataSource('mitsuConnection') ds: DataSource) {
        super(ds);
    }

    async findSharedPoolCategories(
        query?: SharedPoolsQueryDto,
    ): Promise<BudgetCategory[]> {
        const qb = this.getRepository(BudgetCategory)
            .createQueryBuilder('cat')
            .where('cat.SCOPE = :scope', {
                scope: BudgetCategoryScope.SHARED_POOL,
            })
            .orderBy('cat.MAIN_TYPE_CODE', 'ASC')
            .addOrderBy('cat.CODE', 'ASC')
            .addOrderBy('cat.ID', 'ASC');

        if (!query?.includeInactive) {
            qb.andWhere('cat.IS_ACTIVE = :isActive', { isActive: 1 });
        }
        if (query?.mainTypeCode?.trim()) {
            qb.andWhere('cat.MAIN_TYPE_CODE = :mainTypeCode', {
                mainTypeCode: query.mainTypeCode.trim(),
            });
        }
        if (query?.ownerDeptId?.trim()) {
            qb.andWhere('cat.OWNER_DEPT_ID = :ownerDeptId', {
                ownerDeptId: query.ownerDeptId.trim(),
            });
        }

        return qb.getMany();
    }

    async findCategoryById(categoryId: number): Promise<BudgetCategory | null> {
        return this.getRepository(BudgetCategory).findOne({
            where: { ID: categoryId },
        });
    }

    async findPoolBudgetLines(params: {
        categoryIds: number[];
        fiscalYear?: number;
        cycleType?: BudgetCycleType;
    }): Promise<BudgetLine[]> {
        if (!params.categoryIds.length) {
            return [];
        }

        const qb = this.getRepository(BudgetLine)
            .createQueryBuilder('line')
            .innerJoinAndSelect('line.plan', 'plan')
            .leftJoinAndSelect('plan.cycle', 'cycle')
            .where('line.CATEGORY_ID IN (:...categoryIds)', {
                categoryIds: params.categoryIds,
            })
            .andWhere('line.TARGET_YEAR = plan.FISCAL_YEAR');

        if (params.fiscalYear !== undefined) {
            qb.andWhere('plan.FISCAL_YEAR = :fiscalYear', {
                fiscalYear: params.fiscalYear,
            });
        }
        if (params.cycleType) {
            qb.andWhere('plan.CYCLE_TYPE = :cycleType', {
                cycleType: params.cycleType,
            });
        }

        return qb.getMany();
    }

    async findPoolConsumerAggregates(params: {
        categoryIds: number[];
        fiscalYear?: number;
        consumerDivId?: string;
        consumerDeptId?: string;
        consumerCostCenterId?: string;
    }): Promise<PoolConsumerRawAggregate[]> {
        if (!params.categoryIds.length) {
            return [];
        }

        const qb = this.getRepository(BudgetTransaction)
            .createQueryBuilder('tx')
            .innerJoin('tx.budgetLine', 'line')
            .innerJoin('line.plan', 'plan')
            .select('line.CATEGORY_ID', 'CATEGORY_ID')
            .addSelect('tx.CONSUMER_DIV_ID', 'CONSUMER_DIV_ID')
            .addSelect('tx.CONSUMER_DEPT_ID', 'CONSUMER_DEPT_ID')
            .addSelect('tx.CONSUMER_COST_CENTER_ID', 'CONSUMER_COST_CENTER_ID')
            .addSelect('tx.TX_TYPE', 'TX_TYPE')
            .addSelect('COALESCE(SUM(tx.AMOUNT_THB), 0)', 'TOTAL_AMOUNT_THB')
            .addSelect('COUNT(tx.ID)', 'TX_COUNT')
            .addSelect('MAX(tx.TX_DATE)', 'LAST_TX_DATE')
            .where('line.CATEGORY_ID IN (:...categoryIds)', {
                categoryIds: params.categoryIds,
            })
            .groupBy('line.CATEGORY_ID')
            .addGroupBy('tx.CONSUMER_DIV_ID')
            .addGroupBy('tx.CONSUMER_DEPT_ID')
            .addGroupBy('tx.CONSUMER_COST_CENTER_ID')
            .addGroupBy('tx.TX_TYPE');

        if (params.fiscalYear !== undefined) {
            qb.andWhere('plan.FISCAL_YEAR = :fiscalYear', {
                fiscalYear: params.fiscalYear,
            });
        }
        if (params.consumerDivId?.trim()) {
            qb.andWhere('tx.CONSUMER_DIV_ID = :consumerDivId', {
                consumerDivId: params.consumerDivId.trim(),
            });
        }
        if (params.consumerDeptId?.trim()) {
            qb.andWhere('tx.CONSUMER_DEPT_ID = :consumerDeptId', {
                consumerDeptId: params.consumerDeptId.trim(),
            });
        }
        if (params.consumerCostCenterId?.trim()) {
            qb.andWhere('tx.CONSUMER_COST_CENTER_ID = :consumerCostCenterId', {
                consumerCostCenterId: params.consumerCostCenterId.trim(),
            });
        }

        const rows = await qb.getRawMany<Record<string, unknown>>();
        return rows.map((row) => ({
            categoryId: Number(row.CATEGORY_ID ?? row.category_id ?? 0),
            consumerDivId:
                (row.CONSUMER_DIV_ID ?? row.consumer_div_id ?? null) as
                    | string
                    | null,
            consumerDeptId:
                (row.CONSUMER_DEPT_ID ?? row.consumer_dept_id ?? null) as
                    | string
                    | null,
            consumerCostCenterId: String(
                row.CONSUMER_COST_CENTER_ID ??
                    row.consumer_cost_center_id ??
                    '',
            ),
            txType: String(row.TX_TYPE ?? row.tx_type ?? '') as BudgetTxType,
            totalAmountThb: roundThb(
                Number(row.TOTAL_AMOUNT_THB ?? row.total_amount_thb ?? 0),
            ),
            txCount: Number(row.TX_COUNT ?? row.tx_count ?? 0),
            lastTxDate: (row.LAST_TX_DATE ?? row.last_tx_date ?? null) as
                | string
                | null,
        }));
    }
}
