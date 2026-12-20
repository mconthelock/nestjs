import {
    BadRequestException,
    ConflictException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import {
    BudgetCycle,
    BudgetCycleStatus,
    BudgetCycleType,
} from 'src/common/Entities/pursys/table/BUDGET_CYCLES.entity';
import { BudgetLine } from 'src/common/Entities/pursys/table/BUDGET_LINES.entity';
import { BudgetPlan } from 'src/common/Entities/pursys/table/BUDGET_PLANS.entity';
import { BudgetActor } from '../common/budget-rbac';
import { BudgetCycleRepository } from './budget-cycle.repository';
import { CreateBudgetCycleDto } from './dto/create-cycle.dto';
import { UpdateBudgetCycleDto } from './dto/update-cycle.dto';
import { RolloverBudgetCycleDto } from './dto/rollover-cycle.dto';

export const FISCAL_MONTH_LABELS: ReadonlyArray<{
    fiscalMonth: number;
    calendarMonth: number;
    label: string;
}> = [
    { fiscalMonth: 1, calendarMonth: 4, label: 'Apr' },
    { fiscalMonth: 2, calendarMonth: 5, label: 'May' },
    { fiscalMonth: 3, calendarMonth: 6, label: 'Jun' },
    { fiscalMonth: 4, calendarMonth: 7, label: 'Jul' },
    { fiscalMonth: 5, calendarMonth: 8, label: 'Aug' },
    { fiscalMonth: 6, calendarMonth: 9, label: 'Sep' },
    { fiscalMonth: 7, calendarMonth: 10, label: 'Oct' },
    { fiscalMonth: 8, calendarMonth: 11, label: 'Nov' },
    { fiscalMonth: 9, calendarMonth: 12, label: 'Dec' },
    { fiscalMonth: 10, calendarMonth: 1, label: 'Jan' },
    { fiscalMonth: 11, calendarMonth: 2, label: 'Feb' },
    { fiscalMonth: 12, calendarMonth: 3, label: 'Mar' },
];

export interface BudgetRolloverResult {
    sourceCycleId: number;
    targetCycleId: number;
    sourceFiscalYear: number;
    targetFiscalYear: number;
    plansCreated: number;
    linesCreated: number;
}

@Injectable()
export class BudgetCyclesService {
    constructor(private readonly cycleRepo: BudgetCycleRepository) {}

    async listCycles(fiscalYear?: number): Promise<BudgetCycle[]> {
        return this.cycleRepo.findAllCycles(fiscalYear);
    }

    async createCycle(
        dto: CreateBudgetCycleDto,
        actor: BudgetActor,
    ): Promise<BudgetCycle> {
        const lockedUntil = dto.LOCKED_UNTIL_MONTH ?? 0;
        this.validateLockedUntilMonth(dto.CYCLE_TYPE, lockedUntil);

        const existing = await this.cycleRepo.findCycleByFiscalYearAndType(
            dto.FISCAL_YEAR,
            dto.CYCLE_TYPE,
        );
        if (existing) {
            throw new ConflictException(
                `Budget cycle FY${dto.FISCAL_YEAR} (${dto.CYCLE_TYPE}) already exists`,
            );
        }

        return this.cycleRepo.saveCycle({
            FISCAL_YEAR: dto.FISCAL_YEAR,
            CYCLE_TYPE: dto.CYCLE_TYPE,
            STATUS: dto.STATUS ?? BudgetCycleStatus.OPEN,
            LOCKED_UNTIL_MONTH: lockedUntil,
            CREATED_BY: dto.CREATED_BY ?? actor.userId,
        });
    }

    async updateCycle(
        id: number,
        dto: UpdateBudgetCycleDto,
    ): Promise<BudgetCycle> {
        const cycle = await this.cycleRepo.findCycleById(id);
        if (!cycle) {
            throw new NotFoundException(`Budget cycle #${id} not found`);
        }

        if (dto.LOCKED_UNTIL_MONTH !== undefined) {
            this.validateLockedUntilMonth(
                cycle.CYCLE_TYPE,
                dto.LOCKED_UNTIL_MONTH,
            );
            cycle.LOCKED_UNTIL_MONTH = dto.LOCKED_UNTIL_MONTH;
        }

        if (dto.STATUS !== undefined) {
            cycle.STATUS = dto.STATUS;
        }

        return this.cycleRepo.saveCycle(cycle);
    }

    /**
     * Annual Roll-over (previous FY OB -> target FY OB):
     *   Y1 -> Y0 (monthly lines preserved)
     *   Y2 -> Y1 REFERENCE_TOTAL_THB (AMOUNT_THB = 0, REFERENCE_TOTAL_THB = prev Y2 amount)
     *   Y3 -> Y2
     *   Y4 -> Y3
     *   Y4 = 0
     */
    async rolloverCycle(
        targetCycleId: number,
        dto?: RolloverBudgetCycleDto,
    ): Promise<BudgetRolloverResult> {
        const targetCycle = await this.cycleRepo.findCycleById(targetCycleId);
        if (!targetCycle) {
            throw new NotFoundException(
                `Target budget cycle #${targetCycleId} not found`,
            );
        }
        if (targetCycle.CYCLE_TYPE !== BudgetCycleType.OB) {
            throw new BadRequestException(
                `Annual roll-over can only target an OB cycle (got ${targetCycle.CYCLE_TYPE})`,
            );
        }
        if (targetCycle.STATUS !== BudgetCycleStatus.OPEN) {
            throw new BadRequestException(
                `Target budget cycle #${targetCycleId} must be OPEN to roll over`,
            );
        }

        const existingTargetPlans =
            await this.cycleRepo.countPlansByCycleId(targetCycleId);
        if (existingTargetPlans > 0) {
            throw new ConflictException(
                `Target budget cycle #${targetCycleId} already has ${existingTargetPlans} plan(s); roll-over aborted`,
            );
        }

        const sourceCycle = dto?.sourceCycleId
            ? await this.cycleRepo.findCycleById(dto.sourceCycleId)
            : await this.cycleRepo.findCycleByFiscalYearAndType(
                  targetCycle.FISCAL_YEAR - 1,
                  BudgetCycleType.OB,
              );

        if (!sourceCycle) {
            throw new NotFoundException(
                `Previous OB cycle for FY${targetCycle.FISCAL_YEAR - 1} not found`,
            );
        }
        if (sourceCycle.CYCLE_TYPE !== BudgetCycleType.OB) {
            throw new BadRequestException(
                `Roll-over source cycle must be OB (got ${sourceCycle.CYCLE_TYPE})`,
            );
        }

        const sourcePlans = await this.cycleRepo.findPlansWithLinesByCycleId(
            sourceCycle.ID,
        );
        const latestPlanByCostCenter =
            this.selectLatestPlanPerCostCenter(sourcePlans);

        let plansCreated = 0;
        let linesCreated = 0;

        const srcFY = sourceCycle.FISCAL_YEAR;
        const tgtFY = targetCycle.FISCAL_YEAR;

        for (const srcPlan of latestPlanByCostCenter) {
            const newPlan = await this.cycleRepo.savePlan({
                CYCLE_ID: targetCycle.ID,
                FISCAL_YEAR: tgtFY,
                CYCLE_TYPE: targetCycle.CYCLE_TYPE,
                DIV_ID: srcPlan.DIV_ID,
                DEPT_ID: srcPlan.DEPT_ID,
                COST_CENTER_ID: srcPlan.COST_CENTER_ID,
                VERSION_NO: 1,
                IS_SNAPSHOT: false,
                SRC_NFRMNO: null,
                SRC_VORGNO: null,
                SRC_CYEAR: null,
                SRC_CYEAR2: null,
                SRC_NRUNNO: null,
                APPROVED_BY: null,
                APPROVED_AT: null,
            });
            plansCreated += 1;

            const rolledLines = this.buildRolledLines(
                newPlan.ID,
                srcPlan.lines ?? [],
                srcFY,
                tgtFY,
            );
            if (rolledLines.length > 0) {
                await this.cycleRepo.saveLines(rolledLines);
                linesCreated += rolledLines.length;
            }
        }

        return {
            sourceCycleId: sourceCycle.ID,
            targetCycleId: targetCycle.ID,
            sourceFiscalYear: srcFY,
            targetFiscalYear: tgtFY,
            plansCreated,
            linesCreated,
        };
    }

    buildRolledLines(
        newPlanId: number,
        sourceLines: BudgetLine[],
        srcFY: number,
        tgtFY: number,
    ): Partial<BudgetLine>[] {
        const rolled: Partial<BudgetLine>[] = [];
        const categoryIds = new Set<number>();

        const srcY1 = srcFY;
        const srcY2 = srcFY + 1;
        const srcY3 = srcFY + 2;
        const srcY4 = srcFY + 3;

        const tgtY0 = tgtFY - 1;
        const tgtY1 = tgtFY;
        const tgtY2 = tgtFY + 1;
        const tgtY3 = tgtFY + 2;
        const tgtY4 = tgtFY + 3;

        for (const line of sourceLines) {
            categoryIds.add(line.CATEGORY_ID);

            if (line.TARGET_YEAR === srcY1) {
                // Y1 -> Y0 (keep monthly breakdown & amount)
                rolled.push({
                    PLAN_ID: newPlanId,
                    CATEGORY_ID: line.CATEGORY_ID,
                    TARGET_YEAR: tgtY0,
                    FISCAL_MONTH: line.FISCAL_MONTH,
                    AMOUNT_THB: line.AMOUNT_THB,
                    PAYMENT_OFFSET_MONTHS: line.PAYMENT_OFFSET_MONTHS,
                    REFERENCE_TOTAL_THB: null,
                });
            } else if (line.TARGET_YEAR === srcY2) {
                // Y2 -> Y1 REFERENCE_TOTAL_THB
                rolled.push({
                    PLAN_ID: newPlanId,
                    CATEGORY_ID: line.CATEGORY_ID,
                    TARGET_YEAR: tgtY1,
                    FISCAL_MONTH: null,
                    AMOUNT_THB: 0,
                    PAYMENT_OFFSET_MONTHS: line.PAYMENT_OFFSET_MONTHS,
                    REFERENCE_TOTAL_THB: line.AMOUNT_THB,
                });
            } else if (line.TARGET_YEAR === srcY3) {
                // Y3 -> Y2
                rolled.push({
                    PLAN_ID: newPlanId,
                    CATEGORY_ID: line.CATEGORY_ID,
                    TARGET_YEAR: tgtY2,
                    FISCAL_MONTH: null,
                    AMOUNT_THB: line.AMOUNT_THB,
                    PAYMENT_OFFSET_MONTHS: line.PAYMENT_OFFSET_MONTHS,
                    REFERENCE_TOTAL_THB: null,
                });
            } else if (line.TARGET_YEAR === srcY4) {
                // Y4 -> Y3
                rolled.push({
                    PLAN_ID: newPlanId,
                    CATEGORY_ID: line.CATEGORY_ID,
                    TARGET_YEAR: tgtY3,
                    FISCAL_MONTH: null,
                    AMOUNT_THB: line.AMOUNT_THB,
                    PAYMENT_OFFSET_MONTHS: line.PAYMENT_OFFSET_MONTHS,
                    REFERENCE_TOTAL_THB: null,
                });
            }
        }

        // Y4 = 0 for every category present in the rolled-over plan
        for (const categoryId of categoryIds) {
            rolled.push({
                PLAN_ID: newPlanId,
                CATEGORY_ID: categoryId,
                TARGET_YEAR: tgtY4,
                FISCAL_MONTH: null,
                AMOUNT_THB: 0,
                PAYMENT_OFFSET_MONTHS: 0,
                REFERENCE_TOTAL_THB: null,
            });
        }

        return rolled;
    }

    private selectLatestPlanPerCostCenter(plans: BudgetPlan[]): BudgetPlan[] {
        const byCostCenter = new Map<string, BudgetPlan>();
        for (const plan of plans) {
            const existing = byCostCenter.get(plan.COST_CENTER_ID);
            if (!existing || plan.VERSION_NO > existing.VERSION_NO) {
                byCostCenter.set(plan.COST_CENTER_ID, plan);
            }
        }
        return Array.from(byCostCenter.values());
    }

    private validateLockedUntilMonth(
        cycleType: BudgetCycleType,
        lockedUntilMonth: number,
    ): void {
        if (
            !Number.isInteger(lockedUntilMonth) ||
            lockedUntilMonth < 0 ||
            lockedUntilMonth > 12
        ) {
            throw new BadRequestException(
                'LOCKED_UNTIL_MONTH must be an integer between 0 and 12 (1=Apr..12=Mar)',
            );
        }
        if (cycleType === BudgetCycleType.OB && lockedUntilMonth > 0) {
            throw new BadRequestException(
                'LOCKED_UNTIL_MONTH must be 0 for OB cycles; actual lock applies to MYR/FYR only',
            );
        }
    }
}
