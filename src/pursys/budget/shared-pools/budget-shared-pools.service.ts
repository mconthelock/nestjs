import {
    BadRequestException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import {
    BudgetCategory,
    BudgetCategoryScope,
} from 'src/common/Entities/pursys/table/BUDGET_CATEGORIES.entity';
import { BudgetCycleType } from 'src/common/Entities/pursys/table/BUDGET_CYCLES.entity';
import { BudgetLine } from 'src/common/Entities/pursys/table/BUDGET_LINES.entity';
import { BudgetPlan } from 'src/common/Entities/pursys/table/BUDGET_PLANS.entity';
import { BudgetTxType } from 'src/common/Entities/pursys/table/BUDGET_TRANSACTIONS.entity';
import { selectEffectivePlansPerFyAndCc } from '../common/budget-fiscal.util';
import { roundThb } from '../plans/budget-payment-calculator.service';
import {
    BudgetSharedPoolRepository,
    PoolConsumerRawAggregate,
} from './budget-shared-pool.repository';
import { SharedPoolConsumersQueryDto } from './dto/shared-pool-consumers-query.dto';
import { SharedPoolsQueryDto } from './dto/shared-pools-query.dto';

export interface SharedPoolConsumerBreakdownItem {
    consumerDivId: string | null;
    consumerDeptId: string | null;
    consumerCostCenterId: string;
    committedThb: number;
    actualThb: number;
    totalUsedThb: number;
    shareOfUsagePct: number;
    txCount: number;
    lastTxDate: string | null;
}

export interface SharedPoolOrgRollupItem {
    id: string;
    committedThb: number;
    actualThb: number;
    totalUsedThb: number;
    shareOfUsagePct: number;
    txCount: number;
}

export interface SharedPoolSummaryItem {
    categoryId: number;
    mainTypeCode: string;
    code: string;
    nameTh: string;
    nameEn: string | null;
    ownerDeptId: string | null;
    glAccountCode: string | null;
    isActive: boolean;
    totalBudgetThb: number;
    committedThb: number;
    actualThb: number;
    totalUsedThb: number;
    availableThb: number;
    utilizationPct: number;
    consumerCount: number;
}

export interface SharedPoolConsumersDetailResponse {
    category: {
        id: number;
        mainTypeCode: string;
        code: string;
        nameTh: string;
        nameEn: string | null;
        ownerDeptId: string | null;
        glAccountCode: string | null;
        isActive: boolean;
    };
    fiscalYear: number | null;
    totalBudgetThb: number;
    totalCommittedThb: number;
    totalActualThb: number;
    totalUsedThb: number;
    availableThb: number;
    utilizationPct: number;
    consumers: SharedPoolConsumerBreakdownItem[];
    byDivision: SharedPoolOrgRollupItem[];
    byDepartment: SharedPoolOrgRollupItem[];
}

@Injectable()
export class BudgetSharedPoolsService {
    constructor(private readonly poolRepo: BudgetSharedPoolRepository) {}

    async listSharedPools(
        query?: SharedPoolsQueryDto,
    ): Promise<SharedPoolSummaryItem[]> {
        const categories = await this.poolRepo.findSharedPoolCategories(query);
        if (!categories.length) {
            return [];
        }

        const categoryIds = categories.map((c) => c.ID);
        const [lines, aggregates] = await Promise.all([
            this.poolRepo.findPoolBudgetLines({
                categoryIds,
                fiscalYear: query?.fiscalYear,
                cycleType: query?.cycleType,
            }),
            this.poolRepo.findPoolConsumerAggregates({
                categoryIds,
                fiscalYear: query?.fiscalYear,
            }),
        ]);

        const budgetByCat = this.sumPoolBudgetsByCategory(
            lines,
            query?.cycleType,
        );
        const aggregatesByCat = new Map<number, PoolConsumerRawAggregate[]>();
        for (const row of aggregates) {
            const list = aggregatesByCat.get(row.categoryId) ?? [];
            list.push(row);
            aggregatesByCat.set(row.categoryId, list);
        }

        return categories.map((cat) => {
            const totalBudgetThb = roundThb(budgetByCat.get(cat.ID) ?? 0);
            const consumers = this.buildConsumerBreakdown(
                aggregatesByCat.get(cat.ID) ?? [],
            );
            const committedThb = roundThb(
                consumers.reduce((sum, c) => sum + c.committedThb, 0),
            );
            const actualThb = roundThb(
                consumers.reduce((sum, c) => sum + c.actualThb, 0),
            );
            const totalUsedThb = roundThb(committedThb + actualThb);
            const availableThb = roundThb(totalBudgetThb - totalUsedThb);
            const utilizationPct =
                totalBudgetThb > 0
                    ? roundThb((totalUsedThb / totalBudgetThb) * 100)
                    : 0;

            return {
                categoryId: cat.ID,
                mainTypeCode: cat.MAIN_TYPE_CODE,
                code: cat.CODE,
                nameTh: cat.NAME_TH,
                nameEn: cat.NAME_EN,
                ownerDeptId: cat.OWNER_DEPT_ID,
                glAccountCode: cat.GL_ACCOUNT_CODE,
                isActive: Boolean(cat.IS_ACTIVE),
                totalBudgetThb,
                committedThb,
                actualThb,
                totalUsedThb,
                availableThb,
                utilizationPct,
                consumerCount: consumers.length,
            };
        });
    }

    async getPoolConsumers(
        categoryId: number,
        query?: SharedPoolConsumersQueryDto,
    ): Promise<SharedPoolConsumersDetailResponse> {
        const category = await this.poolRepo.findCategoryById(categoryId);
        if (!category) {
            throw new NotFoundException(
                `Budget category #${categoryId} not found`,
            );
        }
        if (category.SCOPE !== BudgetCategoryScope.SHARED_POOL) {
            throw new BadRequestException(
                `Budget category #${categoryId} ('${category.CODE}') is '${category.SCOPE}', not SHARED_POOL`,
            );
        }

        const [lines, aggregates] = await Promise.all([
            this.poolRepo.findPoolBudgetLines({
                categoryIds: [categoryId],
                fiscalYear: query?.fiscalYear,
                cycleType: query?.cycleType,
            }),
            this.poolRepo.findPoolConsumerAggregates({
                categoryIds: [categoryId],
                fiscalYear: query?.fiscalYear,
                consumerDivId: query?.consumerDivId,
                consumerDeptId: query?.consumerDeptId,
                consumerCostCenterId: query?.consumerCostCenterId,
            }),
        ]);

        const budgetByCat = this.sumPoolBudgetsByCategory(
            lines,
            query?.cycleType,
        );
        const totalBudgetThb = roundThb(budgetByCat.get(categoryId) ?? 0);

        const consumers = this.buildConsumerBreakdown(aggregates);
        const totalCommittedThb = roundThb(
            consumers.reduce((sum, c) => sum + c.committedThb, 0),
        );
        const totalActualThb = roundThb(
            consumers.reduce((sum, c) => sum + c.actualThb, 0),
        );
        const totalUsedThb = roundThb(totalCommittedThb + totalActualThb);
        const availableThb = roundThb(totalBudgetThb - totalUsedThb);
        const utilizationPct =
            totalBudgetThb > 0
                ? roundThb((totalUsedThb / totalBudgetThb) * 100)
                : 0;

        return {
            category: this.toCategorySummary(category),
            fiscalYear: query?.fiscalYear ?? null,
            totalBudgetThb,
            totalCommittedThb,
            totalActualThb,
            totalUsedThb,
            availableThb,
            utilizationPct,
            consumers,
            byDivision: this.rollupByOrg(
                consumers,
                (c) => c.consumerDivId ?? 'UNASSIGNED',
                totalUsedThb,
            ),
            byDepartment: this.rollupByOrg(
                consumers,
                (c) => c.consumerDeptId ?? 'UNASSIGNED',
                totalUsedThb,
            ),
        };
    }

    // ─── Helpers ───────────────────────────────────────────────────────────────

    private sumPoolBudgetsByCategory(
        lines: BudgetLine[],
        preferredCycleType?: BudgetCycleType,
    ): Map<number, number> {
        const planMap = new Map<number, BudgetPlan>();
        for (const line of lines) {
            if (line.plan && !planMap.has(line.plan.ID)) {
                planMap.set(line.plan.ID, line.plan);
            }
        }

        const effectivePlanIds = new Set(
            selectEffectivePlansPerFyAndCc(
                Array.from(planMap.values()),
                preferredCycleType,
            ).map((p) => p.ID),
        );

        // Group lines by (planId, categoryId) so monthly lines take precedence over annual fallback lines
        const grouped = new Map<string, BudgetLine[]>();
        for (const line of lines) {
            if (!effectivePlanIds.has(line.PLAN_ID)) {
                continue;
            }
            const key = `${line.PLAN_ID}:${line.CATEGORY_ID}`;
            const list = grouped.get(key) ?? [];
            list.push(line);
            grouped.set(key, list);
        }

        const totals = new Map<number, number>();
        for (const groupLines of grouped.values()) {
            const categoryId = groupLines[0].CATEGORY_ID;
            const monthlyLines = groupLines.filter(
                (l) => l.FISCAL_MONTH !== null,
            );
            const activeLines = monthlyLines.length ? monthlyLines : groupLines;
            const sum = activeLines.reduce(
                (acc, l) => acc + Number(l.AMOUNT_THB ?? 0),
                0,
            );
            totals.set(
                categoryId,
                roundThb((totals.get(categoryId) ?? 0) + sum),
            );
        }

        return totals;
    }

    private buildConsumerBreakdown(
        rows: PoolConsumerRawAggregate[],
    ): SharedPoolConsumerBreakdownItem[] {
        const byConsumer = new Map<
            string,
            {
                consumerDivId: string | null;
                consumerDeptId: string | null;
                consumerCostCenterId: string;
                committedThb: number;
                actualThb: number;
                txCount: number;
                lastTxDate: string | null;
            }
        >();

        for (const row of rows) {
            const key = `${row.consumerDivId ?? ''}::${row.consumerDeptId ?? ''}::${row.consumerCostCenterId}`;
            const current = byConsumer.get(key) ?? {
                consumerDivId: row.consumerDivId,
                consumerDeptId: row.consumerDeptId,
                consumerCostCenterId: row.consumerCostCenterId,
                committedThb: 0,
                actualThb: 0,
                txCount: 0,
                lastTxDate: null,
            };

            if (row.txType === BudgetTxType.COMMITMENT) {
                current.committedThb = roundThb(
                    current.committedThb + row.totalAmountThb,
                );
            } else if (row.txType === BudgetTxType.ACTUAL) {
                current.actualThb = roundThb(
                    current.actualThb + row.totalAmountThb,
                );
            }

            current.txCount += row.txCount;
            if (
                row.lastTxDate &&
                (!current.lastTxDate || row.lastTxDate > current.lastTxDate)
            ) {
                current.lastTxDate = row.lastTxDate;
            }

            byConsumer.set(key, current);
        }

        const list = Array.from(byConsumer.values()).map((item) => ({
            ...item,
            totalUsedThb: roundThb(item.committedThb + item.actualThb),
            shareOfUsagePct: 0,
        }));

        const grandUsed = roundThb(
            list.reduce((sum, item) => sum + item.totalUsedThb, 0),
        );

        return list
            .map((item) => ({
                ...item,
                shareOfUsagePct:
                    grandUsed > 0
                        ? roundThb((item.totalUsedThb / grandUsed) * 100)
                        : 0,
            }))
            .sort((a, b) => b.totalUsedThb - a.totalUsedThb);
    }

    private rollupByOrg(
        consumers: SharedPoolConsumerBreakdownItem[],
        keySelector: (item: SharedPoolConsumerBreakdownItem) => string,
        grandUsed: number,
    ): SharedPoolOrgRollupItem[] {
        const map = new Map<string, SharedPoolOrgRollupItem>();
        for (const item of consumers) {
            const id = keySelector(item);
            const existing = map.get(id) ?? {
                id,
                committedThb: 0,
                actualThb: 0,
                totalUsedThb: 0,
                shareOfUsagePct: 0,
                txCount: 0,
            };
            existing.committedThb = roundThb(
                existing.committedThb + item.committedThb,
            );
            existing.actualThb = roundThb(existing.actualThb + item.actualThb);
            existing.totalUsedThb = roundThb(
                existing.totalUsedThb + item.totalUsedThb,
            );
            existing.txCount += item.txCount;
            map.set(id, existing);
        }

        return Array.from(map.values())
            .map((item) => ({
                ...item,
                shareOfUsagePct:
                    grandUsed > 0
                        ? roundThb((item.totalUsedThb / grandUsed) * 100)
                        : 0,
            }))
            .sort((a, b) => b.totalUsedThb - a.totalUsedThb);
    }

    private toCategorySummary(cat: BudgetCategory) {
        return {
            id: cat.ID,
            mainTypeCode: cat.MAIN_TYPE_CODE,
            code: cat.CODE,
            nameTh: cat.NAME_TH,
            nameEn: cat.NAME_EN,
            ownerDeptId: cat.OWNER_DEPT_ID,
            glAccountCode: cat.GL_ACCOUNT_CODE,
            isActive: Boolean(cat.IS_ACTIVE),
        };
    }
}
