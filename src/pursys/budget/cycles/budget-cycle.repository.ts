import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { BaseRepository } from 'src/common/repositories/base-repository';
import {
    BudgetCycle,
    BudgetCycleType,
} from 'src/common/Entities/pursys/table/BUDGET_CYCLES.entity';
import { BudgetPlan } from 'src/common/Entities/pursys/table/BUDGET_PLANS.entity';
import { BudgetLine } from 'src/common/Entities/pursys/table/BUDGET_LINES.entity';

@Injectable()
export class BudgetCycleRepository extends BaseRepository {
    constructor(@InjectDataSource('mitsuConnection') ds: DataSource) {
        super(ds);
    }

    async findAllCycles(fiscalYear?: number): Promise<BudgetCycle[]> {
        const repo = this.getRepository(BudgetCycle);
        const where = fiscalYear ? { FISCAL_YEAR: fiscalYear } : {};
        return repo.find({
            where,
            order: { FISCAL_YEAR: 'DESC', ID: 'ASC' },
        });
    }

    async findCycleById(id: number): Promise<BudgetCycle | null> {
        return this.getRepository(BudgetCycle).findOne({
            where: { ID: id },
        });
    }

    async findCycleByFiscalYearAndType(
        fiscalYear: number,
        cycleType: BudgetCycleType,
    ): Promise<BudgetCycle | null> {
        return this.getRepository(BudgetCycle).findOne({
            where: { FISCAL_YEAR: fiscalYear, CYCLE_TYPE: cycleType },
        });
    }

    async saveCycle(data: Partial<BudgetCycle>): Promise<BudgetCycle> {
        const repo = this.getRepository(BudgetCycle);
        return repo.save(repo.create(data));
    }

    async findPlansWithLinesByCycleId(cycleId: number): Promise<BudgetPlan[]> {
        return this.getRepository(BudgetPlan).find({
            where: { CYCLE_ID: cycleId },
            relations: ['lines'],
            order: { VERSION_NO: 'DESC', ID: 'ASC' },
        });
    }

    async countPlansByCycleId(cycleId: number): Promise<number> {
        return this.getRepository(BudgetPlan).count({
            where: { CYCLE_ID: cycleId },
        });
    }

    async savePlan(data: Partial<BudgetPlan>): Promise<BudgetPlan> {
        const repo = this.getRepository(BudgetPlan);
        return repo.save(repo.create(data));
    }

    async saveLines(lines: Partial<BudgetLine>[]): Promise<BudgetLine[]> {
        if (!lines.length) {
            return [];
        }
        const repo = this.getRepository(BudgetLine);
        const entities = lines.map((line) => repo.create(line));
        return repo.save(entities);
    }
}
