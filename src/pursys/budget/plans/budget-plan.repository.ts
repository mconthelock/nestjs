import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, In } from 'typeorm';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { BudgetCategory } from 'src/common/Entities/pursys/table/BUDGET_CATEGORIES.entity';
import { BudgetLine } from 'src/common/Entities/pursys/table/BUDGET_LINES.entity';
import { BudgetMainType } from 'src/common/Entities/pursys/table/BUDGET_MAIN_TYPES.entity';
import { BudgetPaymentPlan } from 'src/common/Entities/pursys/table/BUDGET_PAYMENT_PLANS.entity';
import { BudgetPlan } from 'src/common/Entities/pursys/table/BUDGET_PLANS.entity';
import { ListBudgetPlansQueryDto } from './dto/list-plans-query.dto';

@Injectable()
export class BudgetPlanRepository extends BaseRepository {
    constructor(@InjectDataSource('mitsuConnection') ds: DataSource) {
        super(ds);
    }

    async findPlans(filters?: ListBudgetPlansQueryDto): Promise<BudgetPlan[]> {
        const qb = this.getRepository(BudgetPlan)
            .createQueryBuilder('plan')
            .leftJoinAndSelect('plan.cycle', 'cycle')
            .orderBy('plan.FISCAL_YEAR', 'DESC')
            .addOrderBy('plan.VERSION_NO', 'DESC')
            .addOrderBy('plan.ID', 'DESC');

        if (filters?.cycleId !== undefined) {
            qb.andWhere('plan.CYCLE_ID = :cycleId', {
                cycleId: filters.cycleId,
            });
        }
        if (filters?.fiscalYear !== undefined) {
            qb.andWhere('plan.FISCAL_YEAR = :fiscalYear', {
                fiscalYear: filters.fiscalYear,
            });
        }
        if (filters?.cycleType) {
            qb.andWhere('plan.CYCLE_TYPE = :cycleType', {
                cycleType: filters.cycleType,
            });
        }
        if (filters?.divId?.trim()) {
            qb.andWhere('plan.DIV_ID = :divId', {
                divId: filters.divId.trim(),
            });
        }
        if (filters?.deptId?.trim()) {
            qb.andWhere('plan.DEPT_ID = :deptId', {
                deptId: filters.deptId.trim(),
            });
        }
        if (filters?.costCenterId?.trim()) {
            qb.andWhere('plan.COST_CENTER_ID = :costCenterId', {
                costCenterId: filters.costCenterId.trim(),
            });
        }
        if (filters?.isSnapshot !== undefined) {
            qb.andWhere('plan.IS_SNAPSHOT = :isSnapshot', {
                isSnapshot: filters.isSnapshot ? 1 : 0,
            });
        }

        return qb.getMany();
    }

    async findPlanByIdWithDetails(id: number): Promise<BudgetPlan | null> {
        return this.getRepository(BudgetPlan).findOne({
            where: { ID: id },
            relations: ['cycle', 'lines', 'lines.paymentPlans'],
        });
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

    async findCategoriesByIds(ids: number[]): Promise<BudgetCategory[]> {
        if (!ids.length) {
            return [];
        }
        return this.getRepository(BudgetCategory).find({
            where: { ID: In(ids) },
        });
    }

    async saveBudgetLine(data: Partial<BudgetLine>): Promise<BudgetLine> {
        const repo = this.getRepository(BudgetLine);
        return repo.save(repo.create(data));
    }

    async saveBudgetLines(
        lines: Partial<BudgetLine>[],
    ): Promise<BudgetLine[]> {
        if (!lines.length) {
            return [];
        }
        const repo = this.getRepository(BudgetLine);
        return repo.save(lines.map((line) => repo.create(line)));
    }

    async deleteAutoPaymentPlansByLineIds(lineIds: number[]): Promise<void> {
        if (!lineIds.length) {
            return;
        }
        await this.getRepository(BudgetPaymentPlan)
            .createQueryBuilder()
            .delete()
            .from(BudgetPaymentPlan)
            .where('BUDGET_LINE_ID IN (:...lineIds)', { lineIds })
            .andWhere('IS_MANUAL_OVERRIDE = :isManual', { isManual: 0 })
            .execute();
    }

    async savePaymentPlans(
        plans: Partial<BudgetPaymentPlan>[],
    ): Promise<BudgetPaymentPlan[]> {
        if (!plans.length) {
            return [];
        }
        const repo = this.getRepository(BudgetPaymentPlan);
        return repo.save(plans.map((p) => repo.create(p)));
    }

    async savePlan(data: Partial<BudgetPlan>): Promise<BudgetPlan> {
        const repo = this.getRepository(BudgetPlan);
        return repo.save(repo.create(data));
    }

    async findPlanBySourceFormKey(key: {
        nfrmno: number;
        vorgno: string;
        cyear: string;
        cyear2: string;
        nrunno: number;
    }): Promise<BudgetPlan | null> {
        return this.getRepository(BudgetPlan).findOne({
            where: {
                SRC_NFRMNO: key.nfrmno,
                SRC_VORGNO: key.vorgno,
                SRC_CYEAR: key.cyear,
                SRC_CYEAR2: key.cyear2,
                SRC_NRUNNO: key.nrunno,
            },
        });
    }

    async findLatestVersionForCycleAndCostCenter(
        cycleId: number,
        costCenterId: string,
    ): Promise<number> {
        const latest = await this.getRepository(BudgetPlan).findOne({
            where: {
                CYCLE_ID: cycleId,
                COST_CENTER_ID: costCenterId,
            },
            order: { VERSION_NO: 'DESC', ID: 'DESC' },
        });
        return latest?.VERSION_NO ?? 0;
    }

    async findApprovedPlansByFiscalYearAndCostCenter(
        fiscalYear: number,
        costCenterId: string,
    ): Promise<BudgetPlan[]> {
        return this.getRepository(BudgetPlan).find({
            where: {
                FISCAL_YEAR: fiscalYear,
                COST_CENTER_ID: costCenterId,
            },
            relations: ['cycle', 'lines', 'lines.paymentPlans'],
            order: { IS_SNAPSHOT: 'DESC', VERSION_NO: 'DESC', ID: 'DESC' },
        });
    }
}
