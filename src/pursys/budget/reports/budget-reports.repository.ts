import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { BaseRepository } from 'src/common/repositories/base-repository';
import {
    BudgetCategory,
    BudgetCategoryScope,
} from 'src/common/Entities/pursys/table/BUDGET_CATEGORIES.entity';
import {
    BudgetCycle,
    BudgetCycleType,
} from 'src/common/Entities/pursys/table/BUDGET_CYCLES.entity';
import { BudgetLine } from 'src/common/Entities/pursys/table/BUDGET_LINES.entity';
import { BudgetMainType } from 'src/common/Entities/pursys/table/BUDGET_MAIN_TYPES.entity';
import { BudgetPlan } from 'src/common/Entities/pursys/table/BUDGET_PLANS.entity';
import { BudgetTransaction } from 'src/common/Entities/pursys/table/BUDGET_TRANSACTIONS.entity';

export interface ReportPlanFilter {
    fiscalYear?: number;
    cycleType?: BudgetCycleType;
    divId?: string;
    deptId?: string;
    costCenterId?: string;
}

export interface ReportTransactionFilter {
    fiscalYear: number;
    startDate: string;
    endDate: string;
    divId?: string;
    deptId?: string;
    costCenterId?: string;
    mainTypeCode?: string;
    categoryId?: number;
    glAccountCode?: string;
}

@Injectable()
export class BudgetReportsRepository extends BaseRepository {
    constructor(@InjectDataSource('mitsuConnection') ds: DataSource) {
        super(ds);
    }

    async findAllCycles(fiscalYear?: number): Promise<BudgetCycle[]> {
        const qb = this.getRepository(BudgetCycle)
            .createQueryBuilder('cycle')
            .orderBy('cycle.FISCAL_YEAR', 'DESC')
            .addOrderBy('cycle.ID', 'DESC');

        if (fiscalYear !== undefined) {
            qb.where('cycle.FISCAL_YEAR = :fiscalYear', { fiscalYear });
        }

        return qb.getMany();
    }

    async findAllMainTypes(): Promise<BudgetMainType[]> {
        return this.getRepository(BudgetMainType).find({
            order: { CODE: 'ASC' },
        });
    }

    async findAllCategories(): Promise<BudgetCategory[]> {
        return this.getRepository(BudgetCategory).find({
            order: { MAIN_TYPE_CODE: 'ASC', CODE: 'ASC', ID: 'ASC' },
        });
    }

    async findPlansWithLines(
        filter?: ReportPlanFilter,
        includePaymentPlans = false,
    ): Promise<BudgetPlan[]> {
        const qb = this.getRepository(BudgetPlan)
            .createQueryBuilder('plan')
            .leftJoinAndSelect('plan.cycle', 'cycle')
            .leftJoinAndSelect('plan.lines', 'line')
            .leftJoinAndSelect('line.category', 'category')
            .orderBy('plan.FISCAL_YEAR', 'ASC')
            .addOrderBy('plan.COST_CENTER_ID', 'ASC')
            .addOrderBy('plan.ID', 'ASC');

        if (includePaymentPlans) {
            qb.leftJoinAndSelect('line.paymentPlans', 'paymentPlan');
        }

        if (filter?.fiscalYear !== undefined) {
            qb.andWhere('plan.FISCAL_YEAR = :fiscalYear', {
                fiscalYear: filter.fiscalYear,
            });
        }
        if (filter?.cycleType) {
            qb.andWhere('plan.CYCLE_TYPE = :cycleType', {
                cycleType: filter.cycleType,
            });
        }
        if (filter?.divId?.trim()) {
            qb.andWhere('plan.DIV_ID = :divId', {
                divId: filter.divId.trim(),
            });
        }
        if (filter?.deptId?.trim()) {
            qb.andWhere('plan.DEPT_ID = :deptId', {
                deptId: filter.deptId.trim(),
            });
        }
        if (filter?.costCenterId?.trim()) {
            qb.andWhere('plan.COST_CENTER_ID = :costCenterId', {
                costCenterId: filter.costCenterId.trim(),
            });
        }

        return qb.getMany();
    }

    async findTransactionsForFiscalYear(
        filter: ReportTransactionFilter,
    ): Promise<BudgetTransaction[]> {
        const qb = this.getRepository(BudgetTransaction)
            .createQueryBuilder('tx')
            .innerJoinAndSelect('tx.budgetLine', 'line')
            .innerJoinAndSelect('line.plan', 'plan')
            .leftJoinAndSelect('line.category', 'category')
            .where('plan.FISCAL_YEAR = :fiscalYear', {
                fiscalYear: filter.fiscalYear,
            })
            .andWhere('tx.TX_DATE >= :startDate', {
                startDate: filter.startDate,
            })
            .andWhere('tx.TX_DATE <= :endDate', {
                endDate: filter.endDate,
            })
            .orderBy('tx.TX_DATE', 'ASC')
            .addOrderBy('tx.ID', 'ASC');

        if (filter.divId?.trim()) {
            qb.andWhere('plan.DIV_ID = :divId', { divId: filter.divId.trim() });
        }
        if (filter.deptId?.trim()) {
            qb.andWhere('plan.DEPT_ID = :deptId', {
                deptId: filter.deptId.trim(),
            });
        }
        if (filter.costCenterId?.trim()) {
            qb.andWhere('plan.COST_CENTER_ID = :costCenterId', {
                costCenterId: filter.costCenterId.trim(),
            });
        }
        if (filter.mainTypeCode?.trim()) {
            qb.andWhere('category.MAIN_TYPE_CODE = :mainTypeCode', {
                mainTypeCode: filter.mainTypeCode.trim(),
            });
        }
        if (filter.categoryId !== undefined) {
            qb.andWhere('line.CATEGORY_ID = :categoryId', {
                categoryId: filter.categoryId,
            });
        }
        if (filter.glAccountCode?.trim()) {
            qb.andWhere('category.GL_ACCOUNT_CODE = :glAccountCode', {
                glAccountCode: filter.glAccountCode.trim(),
            });
        }

        return qb.getMany();
    }

    async findSharedPoolCategories(params?: {
        mainTypeCode?: string;
        categoryId?: number;
        ownerDeptId?: string;
        includeInactive?: boolean;
    }): Promise<BudgetCategory[]> {
        const qb = this.getRepository(BudgetCategory)
            .createQueryBuilder('cat')
            .where('cat.SCOPE = :scope', {
                scope: BudgetCategoryScope.SHARED_POOL,
            })
            .orderBy('cat.MAIN_TYPE_CODE', 'ASC')
            .addOrderBy('cat.CODE', 'ASC')
            .addOrderBy('cat.ID', 'ASC');

        if (!params?.includeInactive) {
            qb.andWhere('cat.IS_ACTIVE = :isActive', { isActive: 1 });
        }
        if (params?.mainTypeCode?.trim()) {
            qb.andWhere('cat.MAIN_TYPE_CODE = :mainTypeCode', {
                mainTypeCode: params.mainTypeCode.trim(),
            });
        }
        if (params?.categoryId !== undefined) {
            qb.andWhere('cat.ID = :categoryId', {
                categoryId: params.categoryId,
            });
        }
        if (params?.ownerDeptId?.trim()) {
            qb.andWhere('cat.OWNER_DEPT_ID = :ownerDeptId', {
                ownerDeptId: params.ownerDeptId.trim(),
            });
        }

        return qb.getMany();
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

    async findSharedPoolTransactions(params: {
        categoryIds: number[];
        fiscalYear?: number;
        consumerDivId?: string;
        consumerDeptId?: string;
        consumerCostCenterId?: string;
    }): Promise<BudgetTransaction[]> {
        if (!params.categoryIds.length) {
            return [];
        }

        const qb = this.getRepository(BudgetTransaction)
            .createQueryBuilder('tx')
            .innerJoinAndSelect('tx.budgetLine', 'line')
            .innerJoinAndSelect('line.plan', 'plan')
            .where('line.CATEGORY_ID IN (:...categoryIds)', {
                categoryIds: params.categoryIds,
            })
            .orderBy('tx.TX_DATE', 'ASC')
            .addOrderBy('tx.ID', 'ASC');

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

        return qb.getMany();
    }
}
