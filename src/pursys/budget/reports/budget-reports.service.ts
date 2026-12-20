import {
    BadRequestException,
    ForbiddenException,
    Inject,
    Injectable,
    Optional,
} from '@nestjs/common';
import {
    BudgetCategory,
    BudgetCategoryScope,
} from 'src/common/Entities/pursys/table/BUDGET_CATEGORIES.entity';
import {
    BudgetCycle,
    BudgetCycleStatus,
    BudgetCycleType,
} from 'src/common/Entities/pursys/table/BUDGET_CYCLES.entity';
import { BudgetMainType } from 'src/common/Entities/pursys/table/BUDGET_MAIN_TYPES.entity';
import { BudgetPlan } from 'src/common/Entities/pursys/table/BUDGET_PLANS.entity';
import {
    BudgetTransaction,
    BudgetTxType,
} from 'src/common/Entities/pursys/table/BUDGET_TRANSACTIONS.entity';
import {
    CYCLE_TYPE_PRIORITY,
    calendarDateToFiscalPeriod,
    fiscalPeriodToDateRange,
} from '../common/budget-fiscal.util';
import { BudgetActor } from '../common/budget-rbac';
import { FISCAL_MONTH_LABELS } from '../cycles/budget-cycles.service';
import {
    getFiscalMonthLabel,
    roundThb,
} from '../plans/budget-payment-calculator.service';
import { BudgetReportsRepository } from './budget-reports.repository';
import {
    ActualVsBudgetQueryDto,
    CashFlowReportQueryDto,
    DashboardQueryDto,
    FiveYearReportQueryDto,
    ReportPeriodMode,
    SharedPoolUsageReportQueryDto,
    VarianceReportQueryDto,
} from './dto/report-queries.dto';
import {
    APPROVED_STATUS_LABEL,
    IN_REVIEW_BUDGET_PROVIDER,
    InReviewBudgetPlanData,
    InReviewBudgetProvider,
    InReviewBudgetQuery,
    PENDING_APPROVAL_LABEL,
} from './in-review-budget.provider';

interface NormalizedPaymentPlan {
    paymentFiscalYear: number;
    paymentFiscalMonth: number;
    paymentAmountThb: number;
    isManualOverride: boolean;
}

interface NormalizedLine {
    categoryId: number;
    targetYear: number;
    fiscalMonth: number | null;
    amountThb: number;
    paymentOffsetMonths: number;
    paymentPlans: NormalizedPaymentPlan[];
}

interface NormalizedPlan {
    id: number | null;
    fiscalYear: number;
    cycleType: BudgetCycleType;
    divId: string | null;
    deptId: string | null;
    costCenterId: string;
    versionNo: number;
    isSnapshot: boolean;
    isPendingApproval: boolean;
    statusLabel: string;
    lines: NormalizedLine[];
}

export interface VarianceMetric {
    diffThb: number;
    diffPct: number | null;
}

export interface ActualVsBudgetMonthCell {
    fiscalMonth: number;
    calendarMonth: number;
    label: string;
    budgetThb: number;
    approvedBudgetThb: number;
    pendingApprovalBudgetThb: number;
    committedThb: number;
    actualThb: number;
    usedThb: number;
    availableThb: number;
}

export interface ActualVsBudgetRow {
    divId: string | null;
    deptId: string | null;
    costCenterId: string;
    mainTypeCode: string;
    mainTypeNameTh: string;
    mainTypeNameEn: string | null;
    categoryId: number;
    categoryCode: string;
    categoryNameTh: string;
    categoryNameEn: string | null;
    scope: BudgetCategoryScope | null;
    glAccountCode: string | null;
    cycleType: BudgetCycleType | null;
    isPendingApproval: boolean;
    statusLabel: string;
    budgetThb: number;
    approvedBudgetThb: number;
    pendingApprovalBudgetThb: number;
    committedThb: number;
    actualThb: number;
    usedThb: number;
    availableThb: number;
    utilizationPct: number;
    months: ActualVsBudgetMonthCell[];
}

export interface ActualVsBudgetGroupRollup {
    key: string;
    label: string;
    budgetThb: number;
    approvedBudgetThb: number;
    pendingApprovalBudgetThb: number;
    committedThb: number;
    actualThb: number;
    usedThb: number;
    availableThb: number;
    utilizationPct: number;
}

export interface ActualVsBudgetReportResponse {
    fiscalYear: number;
    mode: ReportPeriodMode;
    fiscalMonth: number | null;
    upToMonth: number | null;
    cycleTypeFilter: BudgetCycleType | null;
    includeInReview: boolean;
    pendingApprovalCount: number;
    totals: {
        budgetThb: number;
        approvedBudgetThb: number;
        pendingApprovalBudgetThb: number;
        committedThb: number;
        actualThb: number;
        usedThb: number;
        availableThb: number;
        utilizationPct: number;
    };
    rows: ActualVsBudgetRow[];
    byCategory: ActualVsBudgetGroupRollup[];
    byGlAccount: ActualVsBudgetGroupRollup[];
    byOrganization: ActualVsBudgetGroupRollup[];
    monthlySeries: ActualVsBudgetMonthCell[];
}

export interface VarianceReportRow {
    divId: string | null;
    deptId: string | null;
    costCenterId: string;
    mainTypeCode: string;
    mainTypeNameTh: string;
    mainTypeNameEn: string | null;
    categoryId: number;
    categoryCode: string;
    categoryNameTh: string;
    categoryNameEn: string | null;
    glAccountCode: string | null;
    hasOb: boolean;
    hasMyr: boolean;
    hasFyr: boolean;
    obPendingApproval: boolean;
    myrPendingApproval: boolean;
    fyrPendingApproval: boolean;
    isPendingApproval: boolean;
    statusLabel: string;
    pendingCycles: BudgetCycleType[];
    obBudgetThb: number;
    myrBudgetThb: number;
    fyrBudgetThb: number;
    latestBudgetThb: number;
    committedThb: number;
    actualThb: number;
    myrVsOb: VarianceMetric;
    fyrVsMyr: VarianceMetric;
    fyrVsOb: VarianceMetric;
    actualVsOb: VarianceMetric;
    actualVsLatest: VarianceMetric;
}

export interface VarianceReportResponse {
    fiscalYear: number;
    upToMonth: number | null;
    includeInReview: boolean;
    pendingApprovalCount: number;
    totals: {
        obBudgetThb: number;
        myrBudgetThb: number;
        fyrBudgetThb: number;
        latestBudgetThb: number;
        committedThb: number;
        actualThb: number;
        myrVsOb: VarianceMetric;
        fyrVsMyr: VarianceMetric;
        fyrVsOb: VarianceMetric;
        actualVsOb: VarianceMetric;
        actualVsLatest: VarianceMetric;
    };
    rows: VarianceReportRow[];
    byMainType: Array<{
        mainTypeCode: string;
        nameTh: string;
        nameEn: string | null;
        obBudgetThb: number;
        myrBudgetThb: number;
        fyrBudgetThb: number;
        latestBudgetThb: number;
        committedThb: number;
        actualThb: number;
        myrVsOb: VarianceMetric;
        fyrVsMyr: VarianceMetric;
        fyrVsOb: VarianceMetric;
        actualVsOb: VarianceMetric;
        actualVsLatest: VarianceMetric;
    }>;
    byGlAccount: Array<{
        glAccountCode: string;
        obBudgetThb: number;
        myrBudgetThb: number;
        fyrBudgetThb: number;
        latestBudgetThb: number;
        committedThb: number;
        actualThb: number;
        myrVsOb: VarianceMetric;
        fyrVsMyr: VarianceMetric;
        fyrVsOb: VarianceMetric;
        actualVsOb: VarianceMetric;
        actualVsLatest: VarianceMetric;
    }>;
}

export interface FiveYearTrendValues {
    Y0: number;
    Y1: number;
    Y2: number;
    Y3: number;
    Y4: number;
    fiveYearTotalThb: number;
}

export interface FiveYearReportRow extends FiveYearTrendValues {
    divId: string | null;
    deptId: string | null;
    costCenterId: string;
    mainTypeCode: string;
    mainTypeNameTh: string;
    mainTypeNameEn: string | null;
    cycleType: BudgetCycleType | null;
    isPendingApproval: boolean;
    statusLabel: string;
    approvedTotalThb: number;
    pendingApprovalTotalThb: number;
}

export interface FiveYearReportResponse {
    baseFiscalYear: number;
    horizon: {
        Y0: number;
        Y1: number;
        Y2: number;
        Y3: number;
        Y4: number;
    };
    cycleTypeFilter: BudgetCycleType | null;
    includeInReview: boolean;
    pendingApprovalCount: number;
    totals: FiveYearTrendValues & {
        approvedTotalThb: number;
        pendingApprovalTotalThb: number;
    };
    rows: FiveYearReportRow[];
    byDivision: Array<
        FiveYearTrendValues & {
            divId: string;
            isPendingApproval: boolean;
            statusLabel: string;
        }
    >;
    byDepartment: Array<
        FiveYearTrendValues & {
            divId: string | null;
            deptId: string;
            isPendingApproval: boolean;
            statusLabel: string;
        }
    >;
    byMainType: Array<
        FiveYearTrendValues & {
            mainTypeCode: string;
            nameTh: string;
            nameEn: string | null;
            isPendingApproval: boolean;
            statusLabel: string;
        }
    >;
}

export interface SharedPoolUsageConsumerItem {
    categoryId: number;
    categoryCode: string;
    categoryNameTh: string;
    consumerDivId: string | null;
    consumerDeptId: string | null;
    consumerCostCenterId: string;
    committedThb: number;
    actualThb: number;
    totalUsedThb: number;
    shareOfPoolUsagePct: number;
    txCount: number;
    lastTxDate: string | null;
}

export interface SharedPoolUsagePoolItem {
    categoryId: number;
    mainTypeCode: string;
    code: string;
    nameTh: string;
    nameEn: string | null;
    ownerDeptId: string | null;
    glAccountCode: string | null;
    isActive: boolean;
    isPendingApproval: boolean;
    statusLabel: string;
    totalBudgetThb: number;
    approvedBudgetThb: number;
    pendingApprovalBudgetThb: number;
    committedThb: number;
    actualThb: number;
    totalUsedThb: number;
    availableThb: number;
    utilizationPct: number;
    consumerCount: number;
    consumers: SharedPoolUsageConsumerItem[];
}

export interface SharedPoolUsageOrgRollup {
    id: string;
    committedThb: number;
    actualThb: number;
    totalUsedThb: number;
    shareOfUsagePct: number;
    txCount: number;
}

export interface SharedPoolUsageReportResponse {
    fiscalYear: number | null;
    cycleTypeFilter: BudgetCycleType | null;
    includeInReview: boolean;
    pendingApprovalCount: number;
    summary: {
        poolCount: number;
        totalBudgetThb: number;
        approvedBudgetThb: number;
        pendingApprovalBudgetThb: number;
        totalCommittedThb: number;
        totalActualThb: number;
        totalUsedThb: number;
        totalAvailableThb: number;
        utilizationPct: number;
    };
    pools: SharedPoolUsagePoolItem[];
    consumers: SharedPoolUsageConsumerItem[];
    byDivision: SharedPoolUsageOrgRollup[];
    byDepartment: SharedPoolUsageOrgRollup[];
}

export interface CashFlowMonthlyBucket {
    paymentFiscalYear: number;
    paymentFiscalMonth: number;
    calendarYear: number;
    calendarMonth: number;
    monthLabel: string;
    yearMonthLabel: string;
    totalPaymentAmountThb: number;
    approvedAmountThb: number;
    pendingApprovalAmountThb: number;
    manualOverrideAmountThb: number;
    autoCalculatedAmountThb: number;
    lineCount: number;
    isPendingApproval: boolean;
    statusLabel: string;
}

export interface CashFlowReportResponse {
    fiscalYearFilter: number | null;
    paymentFiscalYearFilter: number | null;
    cycleTypeFilter: BudgetCycleType | null;
    includeInReview: boolean;
    pendingApprovalCount: number;
    summary: {
        totalPaymentAmountThb: number;
        approvedAmountThb: number;
        pendingApprovalAmountThb: number;
        manualOverrideAmountThb: number;
        autoCalculatedAmountThb: number;
        fiscalYearsSpanned: number[];
        monthCount: number;
    };
    monthlyForecast: CashFlowMonthlyBucket[];
    crossFyBreakdown: Array<{
        paymentFiscalYear: number;
        totalPaymentAmountThb: number;
        approvedAmountThb: number;
        pendingApprovalAmountThb: number;
        isPendingApproval: boolean;
        statusLabel: string;
    }>;
    byOrganization: Array<{
        divId: string | null;
        deptId: string | null;
        costCenterId: string;
        totalPaymentAmountThb: number;
        approvedAmountThb: number;
        pendingApprovalAmountThb: number;
        isPendingApproval: boolean;
        statusLabel: string;
    }>;
    byGlAccount: Array<{
        glAccountCode: string;
        totalPaymentAmountThb: number;
        approvedAmountThb: number;
        pendingApprovalAmountThb: number;
        isPendingApproval: boolean;
        statusLabel: string;
    }>;
    byCategory: Array<{
        categoryId: number;
        categoryCode: string;
        categoryNameTh: string;
        glAccountCode: string | null;
        totalPaymentAmountThb: number;
        approvedAmountThb: number;
        pendingApprovalAmountThb: number;
        isPendingApproval: boolean;
        statusLabel: string;
    }>;
}

export interface DashboardReportResponse {
    fiscalYear: number;
    asOfMonth: number;
    cycleTypeFilter: BudgetCycleType | null;
    includeInReview: boolean;
    pendingApprovalCount: number;
    activeCycle: {
        id: number;
        fiscalYear: number;
        cycleType: BudgetCycleType;
        status: BudgetCycleStatus;
        lockedUntilMonth: number;
    } | null;
    openCycles: Array<{
        id: number;
        fiscalYear: number;
        cycleType: BudgetCycleType;
        status: BudgetCycleStatus;
        lockedUntilMonth: number;
    }>;
    kpis: {
        fullYearBudgetThb: number;
        approvedBudgetThb: number;
        pendingApprovalBudgetThb: number;
        ytdBudgetThb: number;
        ytdCommittedThb: number;
        ytdActualThb: number;
        ytdUsedThb: number;
        ytdAvailableThb: number;
        ytdUtilizationPct: number;
        fullYearCommittedThb: number;
        fullYearActualThb: number;
        fullYearAvailableThb: number;
        fullYearUtilizationPct: number;
    };
    monthlyTrend: Array<
        ActualVsBudgetMonthCell & {
            cumulativeBudgetThb: number;
            cumulativeUsedThb: number;
        }
    >;
    overBudgetWarnings: Array<{
        divId: string | null;
        deptId: string | null;
        costCenterId: string;
        categoryId: number;
        categoryCode: string;
        categoryNameTh: string;
        categoryNameEn: string | null;
        glAccountCode: string | null;
        isPendingApproval: boolean;
        statusLabel: string;
        ytdBudgetThb: number;
        ytdCommittedThb: number;
        ytdActualThb: number;
        ytdAvailableThb: number;
        overBudgetByThb: number;
    }>;
    byMainType: Array<{
        mainTypeCode: string;
        nameTh: string;
        nameEn: string | null;
        fullYearBudgetThb: number;
        ytdBudgetThb: number;
        ytdCommittedThb: number;
        ytdActualThb: number;
        ytdAvailableThb: number;
        utilizationPct: number;
    }>;
}

@Injectable()
export class BudgetReportsService {
    constructor(
        private readonly reportsRepo: BudgetReportsRepository,
        @Optional()
        @Inject(IN_REVIEW_BUDGET_PROVIDER)
        private readonly inReviewProvider?: InReviewBudgetProvider,
    ) {}

    // ─── Dashboard ─────────────────────────────────────────────────────────────

    async getDashboard(
        query: DashboardQueryDto | undefined,
        actor: BudgetActor,
    ): Promise<DashboardReportResponse> {
        const includeInReview = this.resolveReportVisibility(
            query?.includeInReview,
            actor,
        );
        const { effectiveDeptId, noAccessScope } = this.resolveScopedDeptFilter(
            query?.deptId,
            actor,
        );

        const cycles = await this.reportsRepo.findAllCycles(query?.fiscalYear);
        const fiscalYear = this.resolveFiscalYear(query?.fiscalYear, cycles);
        const fyCycles = cycles.filter((c) => c.FISCAL_YEAR === fiscalYear);
        const asOfMonth = this.resolveAsOfMonth(query?.asOfMonth, fiscalYear);

        const openCycles = fyCycles
            .filter((c) => c.STATUS === BudgetCycleStatus.OPEN)
            .map((c) => ({
                id: c.ID,
                fiscalYear: c.FISCAL_YEAR,
                cycleType: c.CYCLE_TYPE,
                status: c.STATUS,
                lockedUntilMonth: Number(c.LOCKED_UNTIL_MONTH ?? 0),
            }));
        const activeCycleSource =
            fyCycles.find((c) => c.STATUS === BudgetCycleStatus.OPEN) ??
            fyCycles[0] ??
            null;
        const activeCycle = activeCycleSource
            ? {
                  id: activeCycleSource.ID,
                  fiscalYear: activeCycleSource.FISCAL_YEAR,
                  cycleType: activeCycleSource.CYCLE_TYPE,
                  status: activeCycleSource.STATUS,
                  lockedUntilMonth: Number(
                      activeCycleSource.LOCKED_UNTIL_MONTH ?? 0,
                  ),
              }
            : null;

        if (noAccessScope) {
            return {
                fiscalYear,
                asOfMonth,
                cycleTypeFilter: query?.cycleType ?? null,
                includeInReview,
                pendingApprovalCount: 0,
                activeCycle,
                openCycles,
                kpis: {
                    fullYearBudgetThb: 0,
                    approvedBudgetThb: 0,
                    pendingApprovalBudgetThb: 0,
                    ytdBudgetThb: 0,
                    ytdCommittedThb: 0,
                    ytdActualThb: 0,
                    ytdUsedThb: 0,
                    ytdAvailableThb: 0,
                    ytdUtilizationPct: 0,
                    fullYearCommittedThb: 0,
                    fullYearActualThb: 0,
                    fullYearAvailableThb: 0,
                    fullYearUtilizationPct: 0,
                },
                monthlyTrend: this.emptyMonthlySeries().map((cell) => ({
                    ...cell,
                    cumulativeBudgetThb: 0,
                    cumulativeUsedThb: 0,
                })),
                overBudgetWarnings: [],
                byMainType: [],
            };
        }

        const [fullYearReport, ytdReport, mainTypes] = await Promise.all([
            this.buildActualVsBudgetInternal(
                {
                    fiscalYear,
                    cycleType: query?.cycleType,
                    mode: ReportPeriodMode.FULL_YEAR,
                    divId: query?.divId,
                    deptId: effectiveDeptId,
                    costCenterId: query?.costCenterId,
                },
                includeInReview,
                actor,
            ),
            this.buildActualVsBudgetInternal(
                {
                    fiscalYear,
                    cycleType: query?.cycleType,
                    mode: ReportPeriodMode.YTD,
                    upToMonth: asOfMonth,
                    divId: query?.divId,
                    deptId: effectiveDeptId,
                    costCenterId: query?.costCenterId,
                },
                includeInReview,
                actor,
            ),
            this.reportsRepo.findAllMainTypes(),
        ]);

        let cumulativeBudget = 0;
        let cumulativeUsed = 0;
        const monthlyTrend = fullYearReport.monthlySeries.map((cell) => {
            cumulativeBudget = roundThb(cumulativeBudget + cell.budgetThb);
            cumulativeUsed = roundThb(cumulativeUsed + cell.usedThb);
            return {
                ...cell,
                cumulativeBudgetThb: cumulativeBudget,
                cumulativeUsedThb: cumulativeUsed,
            };
        });

        const overBudgetWarnings = ytdReport.rows
            .filter((row) => row.availableThb < 0)
            .map((row) => ({
                divId: row.divId,
                deptId: row.deptId,
                costCenterId: row.costCenterId,
                categoryId: row.categoryId,
                categoryCode: row.categoryCode,
                categoryNameTh: row.categoryNameTh,
                categoryNameEn: row.categoryNameEn,
                glAccountCode: row.glAccountCode,
                isPendingApproval: row.isPendingApproval,
                statusLabel: row.statusLabel,
                ytdBudgetThb: row.budgetThb,
                ytdCommittedThb: row.committedThb,
                ytdActualThb: row.actualThb,
                ytdAvailableThb: row.availableThb,
                overBudgetByThb: roundThb(Math.abs(row.availableThb)),
            }))
            .sort((a, b) => b.overBudgetByThb - a.overBudgetByThb);

        const mainTypeMap = new Map<string, BudgetMainType>(
            mainTypes.map((mt) => [mt.CODE, mt]),
        );
        const mainTypeRollup = new Map<
            string,
            {
                mainTypeCode: string;
                nameTh: string;
                nameEn: string | null;
                fullYearBudgetThb: number;
                ytdBudgetThb: number;
                ytdCommittedThb: number;
                ytdActualThb: number;
            }
        >();

        for (const row of fullYearReport.rows) {
            const mt = mainTypeMap.get(row.mainTypeCode);
            const entry = mainTypeRollup.get(row.mainTypeCode) ?? {
                mainTypeCode: row.mainTypeCode,
                nameTh: mt?.NAME_TH ?? row.mainTypeNameTh,
                nameEn: mt?.NAME_EN ?? row.mainTypeNameEn,
                fullYearBudgetThb: 0,
                ytdBudgetThb: 0,
                ytdCommittedThb: 0,
                ytdActualThb: 0,
            };
            entry.fullYearBudgetThb = roundThb(
                entry.fullYearBudgetThb + row.budgetThb,
            );
            mainTypeRollup.set(row.mainTypeCode, entry);
        }

        for (const row of ytdReport.rows) {
            const mt = mainTypeMap.get(row.mainTypeCode);
            const entry = mainTypeRollup.get(row.mainTypeCode) ?? {
                mainTypeCode: row.mainTypeCode,
                nameTh: mt?.NAME_TH ?? row.mainTypeNameTh,
                nameEn: mt?.NAME_EN ?? row.mainTypeNameEn,
                fullYearBudgetThb: 0,
                ytdBudgetThb: 0,
                ytdCommittedThb: 0,
                ytdActualThb: 0,
            };
            entry.ytdBudgetThb = roundThb(entry.ytdBudgetThb + row.budgetThb);
            entry.ytdCommittedThb = roundThb(
                entry.ytdCommittedThb + row.committedThb,
            );
            entry.ytdActualThb = roundThb(entry.ytdActualThb + row.actualThb);
            mainTypeRollup.set(row.mainTypeCode, entry);
        }

        const byMainType = Array.from(mainTypeRollup.values())
            .sort((a, b) => a.mainTypeCode.localeCompare(b.mainTypeCode))
            .map((item) => {
                const ytdUsed = roundThb(
                    item.ytdCommittedThb + item.ytdActualThb,
                );
                const ytdAvailableThb = roundThb(item.ytdBudgetThb - ytdUsed);
                return {
                    ...item,
                    ytdAvailableThb,
                    utilizationPct: this.computeUtilizationPct(
                        ytdUsed,
                        item.ytdBudgetThb,
                    ),
                };
            });

        return {
            fiscalYear,
            asOfMonth,
            cycleTypeFilter: query?.cycleType ?? null,
            includeInReview,
            pendingApprovalCount: fullYearReport.pendingApprovalCount,
            activeCycle,
            openCycles,
            kpis: {
                fullYearBudgetThb: fullYearReport.totals.budgetThb,
                approvedBudgetThb: fullYearReport.totals.approvedBudgetThb,
                pendingApprovalBudgetThb:
                    fullYearReport.totals.pendingApprovalBudgetThb,
                ytdBudgetThb: ytdReport.totals.budgetThb,
                ytdCommittedThb: ytdReport.totals.committedThb,
                ytdActualThb: ytdReport.totals.actualThb,
                ytdUsedThb: ytdReport.totals.usedThb,
                ytdAvailableThb: ytdReport.totals.availableThb,
                ytdUtilizationPct: ytdReport.totals.utilizationPct,
                fullYearCommittedThb: fullYearReport.totals.committedThb,
                fullYearActualThb: fullYearReport.totals.actualThb,
                fullYearAvailableThb: fullYearReport.totals.availableThb,
                fullYearUtilizationPct: fullYearReport.totals.utilizationPct,
            },
            monthlyTrend,
            overBudgetWarnings,
            byMainType,
        };
    }

    // ─── Report 1: Actual vs Budget ────────────────────────────────────────────

    async getActualVsBudgetReport(
        query: ActualVsBudgetQueryDto | undefined,
        actor: BudgetActor,
    ): Promise<ActualVsBudgetReportResponse> {
        const includeInReview = this.resolveReportVisibility(
            query?.includeInReview,
            actor,
        );
        const { effectiveDeptId, noAccessScope } = this.resolveScopedDeptFilter(
            query?.deptId,
            actor,
        );

        const cycles = await this.reportsRepo.findAllCycles(query?.fiscalYear);
        const fiscalYear = this.resolveFiscalYear(query?.fiscalYear, cycles);
        const mode = query?.mode ?? ReportPeriodMode.FULL_YEAR;
        const fiscalMonth =
            mode === ReportPeriodMode.MONTHLY
                ? (query?.fiscalMonth ?? null)
                : null;
        const upToMonth =
            mode === ReportPeriodMode.YTD
                ? (query?.upToMonth ??
                  query?.fiscalMonth ??
                  this.resolveAsOfMonth(undefined, fiscalYear))
                : null;

        if (noAccessScope) {
            return {
                fiscalYear,
                mode,
                fiscalMonth,
                upToMonth,
                cycleTypeFilter: query?.cycleType ?? null,
                includeInReview,
                pendingApprovalCount: 0,
                totals: {
                    budgetThb: 0,
                    approvedBudgetThb: 0,
                    pendingApprovalBudgetThb: 0,
                    committedThb: 0,
                    actualThb: 0,
                    usedThb: 0,
                    availableThb: 0,
                    utilizationPct: 0,
                },
                rows: [],
                byCategory: [],
                byGlAccount: [],
                byOrganization: [],
                monthlySeries: this.emptyMonthlySeries(),
            };
        }

        return this.buildActualVsBudgetInternal(
            {
                ...query,
                fiscalYear,
                mode,
                fiscalMonth: fiscalMonth ?? undefined,
                upToMonth: upToMonth ?? undefined,
                deptId: effectiveDeptId,
            },
            includeInReview,
            actor,
        );
    }

    private async buildActualVsBudgetInternal(
        params: {
            fiscalYear: number;
            cycleType?: BudgetCycleType;
            mode: ReportPeriodMode;
            fiscalMonth?: number;
            upToMonth?: number;
            divId?: string;
            deptId?: string;
            costCenterId?: string;
            mainTypeCode?: string;
            categoryId?: number;
            glAccountCode?: string;
        },
        includeInReview: boolean,
        actor: BudgetActor,
    ): Promise<ActualVsBudgetReportResponse> {
        const { fiscalYear, mode } = params;
        const upToMonth =
            mode === ReportPeriodMode.YTD
                ? (params.upToMonth ??
                  this.resolveAsOfMonth(undefined, fiscalYear))
                : null;
        const fiscalMonth =
            mode === ReportPeriodMode.MONTHLY
                ? (params.fiscalMonth ?? null)
                : null;

        const txDateBounds = fiscalPeriodToDateRange(fiscalYear, 12);

        const [plans, inReviewRaw, transactions, mainTypes, categories] =
            await Promise.all([
                this.reportsRepo.findPlansWithLines({
                    fiscalYear,
                    cycleType: params.cycleType,
                    divId: params.divId,
                    deptId: params.deptId,
                    costCenterId: params.costCenterId,
                }),
                this.fetchInReviewPlansIfAllowed(
                    {
                        fiscalYear,
                        cycleType: params.cycleType,
                        divId: params.divId,
                        deptId: params.deptId,
                        costCenterId: params.costCenterId,
                    },
                    includeInReview,
                    actor,
                ),
                this.reportsRepo.findTransactionsForFiscalYear({
                    fiscalYear,
                    startDate: txDateBounds.startDate,
                    endDate: txDateBounds.endDate,
                    divId: params.divId,
                    deptId: params.deptId,
                    costCenterId: params.costCenterId,
                    mainTypeCode: params.mainTypeCode,
                    categoryId: params.categoryId,
                    glAccountCode: params.glAccountCode,
                }),
                this.reportsRepo.findAllMainTypes(),
                this.reportsRepo.findAllCategories(),
            ]);

        const mainTypeMap = new Map<string, BudgetMainType>(
            mainTypes.map((mt) => [mt.CODE, mt]),
        );
        const categoryMap = new Map<number, BudgetCategory>(
            categories.map((cat) => [cat.ID, cat]),
        );

        const effectivePlans = this.selectEffectiveNormalizedPlans(
            plans.map((p) => this.normalizeApprovedPlan(p)),
            inReviewRaw.map((p) => this.normalizeInReviewPlan(p)),
            params.cycleType,
        );

        const pendingApprovalCount = effectivePlans.filter(
            (p) => p.isPendingApproval,
        ).length;

        interface RowAccumulator {
            divId: string | null;
            deptId: string | null;
            costCenterId: string;
            categoryId: number;
            cycleType: BudgetCycleType | null;
            isPendingApproval: boolean;
            statusLabel: string;
            monthlyBudgetApproved: number[];
            monthlyBudgetPending: number[];
            annualFallbackBudgetApproved: number;
            annualFallbackBudgetPending: number;
            hasMonthlyBudgetLines: boolean;
            monthlyCommitted: number[];
            monthlyActual: number[];
        }

        const rowMap = new Map<string, RowAccumulator>();
        const getOrCreateRow = (
            costCenterId: string,
            categoryId: number,
            divId: string | null,
            deptId: string | null,
        ): RowAccumulator => {
            const key = `${costCenterId}::${categoryId}`;
            let entry = rowMap.get(key);
            if (!entry) {
                entry = {
                    divId,
                    deptId,
                    costCenterId,
                    categoryId,
                    cycleType: null,
                    isPendingApproval: false,
                    statusLabel: APPROVED_STATUS_LABEL,
                    monthlyBudgetApproved: new Array(12).fill(0),
                    monthlyBudgetPending: new Array(12).fill(0),
                    annualFallbackBudgetApproved: 0,
                    annualFallbackBudgetPending: 0,
                    hasMonthlyBudgetLines: false,
                    monthlyCommitted: new Array(12).fill(0),
                    monthlyActual: new Array(12).fill(0),
                };
                rowMap.set(key, entry);
            }
            return entry;
        };

        for (const plan of effectivePlans) {
            for (const line of plan.lines) {
                if (line.targetYear !== fiscalYear) {
                    continue;
                }
                const cat = categoryMap.get(line.categoryId);
                if (!this.matchesCategoryFilters(cat, line.categoryId, params)) {
                    continue;
                }

                const entry = getOrCreateRow(
                    plan.costCenterId,
                    line.categoryId,
                    plan.divId,
                    plan.deptId,
                );
                entry.cycleType = plan.cycleType;
                if (plan.isPendingApproval) {
                    entry.isPendingApproval = true;
                    entry.statusLabel = PENDING_APPROVAL_LABEL;
                }

                if (
                    line.fiscalMonth !== null &&
                    line.fiscalMonth >= 1 &&
                    line.fiscalMonth <= 12
                ) {
                    entry.hasMonthlyBudgetLines = true;
                    const idx = line.fiscalMonth - 1;
                    if (plan.isPendingApproval) {
                        entry.monthlyBudgetPending[idx] = roundThb(
                            entry.monthlyBudgetPending[idx] + line.amountThb,
                        );
                    } else {
                        entry.monthlyBudgetApproved[idx] = roundThb(
                            entry.monthlyBudgetApproved[idx] + line.amountThb,
                        );
                    }
                } else {
                    if (plan.isPendingApproval) {
                        entry.annualFallbackBudgetPending = roundThb(
                            entry.annualFallbackBudgetPending + line.amountThb,
                        );
                    } else {
                        entry.annualFallbackBudgetApproved = roundThb(
                            entry.annualFallbackBudgetApproved + line.amountThb,
                        );
                    }
                }
            }
        }

        for (const tx of transactions) {
            const line = tx.budgetLine;
            const plan = line?.plan;
            if (!line || !plan) {
                continue;
            }
            const cat = line.category ?? categoryMap.get(line.CATEGORY_ID);
            if (!this.matchesCategoryFilters(cat, line.CATEGORY_ID, params)) {
                continue;
            }

            const txDate = this.toIsoDateString(tx.TX_DATE);
            const period = calendarDateToFiscalPeriod(txDate);
            if (period.fiscalYear !== fiscalYear) {
                continue;
            }

            const entry = getOrCreateRow(
                plan.COST_CENTER_ID,
                line.CATEGORY_ID,
                plan.DIV_ID,
                plan.DEPT_ID,
            );
            const idx = period.fiscalMonth - 1;
            const amt = roundThb(Number(tx.AMOUNT_THB ?? 0));
            if (tx.TX_TYPE === BudgetTxType.COMMITMENT) {
                entry.monthlyCommitted[idx] = roundThb(
                    entry.monthlyCommitted[idx] + amt,
                );
            } else if (tx.TX_TYPE === BudgetTxType.ACTUAL) {
                entry.monthlyActual[idx] = roundThb(
                    entry.monthlyActual[idx] + amt,
                );
            }
        }

        const isMonthIncluded = (m: number): boolean => {
            if (mode === ReportPeriodMode.MONTHLY && fiscalMonth !== null) {
                return m === fiscalMonth;
            }
            if (mode === ReportPeriodMode.YTD && upToMonth !== null) {
                return m <= upToMonth;
            }
            return true;
        };

        const rows: ActualVsBudgetRow[] = [];
        for (const entry of rowMap.values()) {
            const cat = categoryMap.get(entry.categoryId);
            const mainTypeCode = cat?.MAIN_TYPE_CODE ?? '';
            const mt = mainTypeMap.get(mainTypeCode);

            const months: ActualVsBudgetMonthCell[] = FISCAL_MONTH_LABELS.map(
                (meta, idx) => {
                    const approvedBudgetThb = roundThb(
                        entry.monthlyBudgetApproved[idx],
                    );
                    const pendingApprovalBudgetThb = roundThb(
                        entry.monthlyBudgetPending[idx],
                    );
                    const budgetThb = roundThb(
                        approvedBudgetThb + pendingApprovalBudgetThb,
                    );
                    const committedThb = roundThb(entry.monthlyCommitted[idx]);
                    const actualThb = roundThb(entry.monthlyActual[idx]);
                    const usedThb = roundThb(committedThb + actualThb);
                    return {
                        fiscalMonth: meta.fiscalMonth,
                        calendarMonth: meta.calendarMonth,
                        label: meta.label,
                        budgetThb,
                        approvedBudgetThb,
                        pendingApprovalBudgetThb,
                        committedThb,
                        actualThb,
                        usedThb,
                        availableThb: roundThb(budgetThb - usedThb),
                    };
                },
            );

            let approvedBudgetThb = 0;
            let pendingApprovalBudgetThb = 0;
            let committedThb = 0;
            let actualThb = 0;

            for (const cell of months) {
                if (!isMonthIncluded(cell.fiscalMonth)) {
                    continue;
                }
                approvedBudgetThb = roundThb(
                    approvedBudgetThb + cell.approvedBudgetThb,
                );
                pendingApprovalBudgetThb = roundThb(
                    pendingApprovalBudgetThb + cell.pendingApprovalBudgetThb,
                );
                committedThb = roundThb(committedThb + cell.committedThb);
                actualThb = roundThb(actualThb + cell.actualThb);
            }

            if (
                !entry.hasMonthlyBudgetLines &&
                mode === ReportPeriodMode.FULL_YEAR
            ) {
                approvedBudgetThb = roundThb(
                    approvedBudgetThb + entry.annualFallbackBudgetApproved,
                );
                pendingApprovalBudgetThb = roundThb(
                    pendingApprovalBudgetThb + entry.annualFallbackBudgetPending,
                );
            }

            const budgetThb = roundThb(
                approvedBudgetThb + pendingApprovalBudgetThb,
            );
            const usedThb = roundThb(committedThb + actualThb);
            const availableThb = roundThb(budgetThb - usedThb);

            rows.push({
                divId: entry.divId,
                deptId: entry.deptId,
                costCenterId: entry.costCenterId,
                mainTypeCode,
                mainTypeNameTh: mt?.NAME_TH ?? mainTypeCode,
                mainTypeNameEn: mt?.NAME_EN ?? null,
                categoryId: entry.categoryId,
                categoryCode: cat?.CODE ?? `CAT-${entry.categoryId}`,
                categoryNameTh: cat?.NAME_TH ?? `Category #${entry.categoryId}`,
                categoryNameEn: cat?.NAME_EN ?? null,
                scope: cat?.SCOPE ?? null,
                glAccountCode: cat?.GL_ACCOUNT_CODE ?? null,
                cycleType: entry.cycleType,
                isPendingApproval: entry.isPendingApproval,
                statusLabel: entry.statusLabel,
                budgetThb,
                approvedBudgetThb,
                pendingApprovalBudgetThb,
                committedThb,
                actualThb,
                usedThb,
                availableThb,
                utilizationPct: this.computeUtilizationPct(usedThb, budgetThb),
                months,
            });
        }

        rows.sort(
            (a, b) =>
                a.mainTypeCode.localeCompare(b.mainTypeCode) ||
                a.categoryCode.localeCompare(b.categoryCode) ||
                a.costCenterId.localeCompare(b.costCenterId),
        );

        const monthlySeries = this.aggregateMonthlySeries(rows);
        const totals = this.sumActualVsBudgetRows(rows);

        return {
            fiscalYear,
            mode,
            fiscalMonth,
            upToMonth,
            cycleTypeFilter: params.cycleType ?? null,
            includeInReview,
            pendingApprovalCount,
            totals,
            rows,
            byCategory: this.rollupActualVsBudgetRows(
                rows,
                (r) => String(r.categoryId),
                (r) => `${r.categoryCode} - ${r.categoryNameTh}`,
            ),
            byGlAccount: this.rollupActualVsBudgetRows(
                rows,
                (r) => r.glAccountCode ?? 'UNMAPPED',
                (r) => r.glAccountCode ?? 'UNMAPPED',
            ),
            byOrganization: this.rollupActualVsBudgetRows(
                rows,
                (r) =>
                    `${r.divId ?? 'UNASSIGNED'}::${r.deptId ?? 'UNASSIGNED'}::${r.costCenterId}`,
                (r) =>
                    `${r.divId ?? '-'} / ${r.deptId ?? '-'} / ${r.costCenterId}`,
            ),
            monthlySeries,
        };
    }

    // ─── Report 2: Variance Analysis (OB vs MYR vs FYR vs Actual) ──────────────

    async getVarianceReport(
        query: VarianceReportQueryDto | undefined,
        actor: BudgetActor,
    ): Promise<VarianceReportResponse> {
        const includeInReview = this.resolveReportVisibility(
            query?.includeInReview,
            actor,
        );
        const { effectiveDeptId, noAccessScope } = this.resolveScopedDeptFilter(
            query?.deptId,
            actor,
        );

        const cycles = await this.reportsRepo.findAllCycles(query?.fiscalYear);
        const fiscalYear = this.resolveFiscalYear(query?.fiscalYear, cycles);
        const upToMonth = query?.upToMonth ?? null;

        if (noAccessScope) {
            return {
                fiscalYear,
                upToMonth,
                includeInReview,
                pendingApprovalCount: 0,
                totals: {
                    obBudgetThb: 0,
                    myrBudgetThb: 0,
                    fyrBudgetThb: 0,
                    latestBudgetThb: 0,
                    committedThb: 0,
                    actualThb: 0,
                    myrVsOb: this.computeVariance(0, 0),
                    fyrVsMyr: this.computeVariance(0, 0),
                    fyrVsOb: this.computeVariance(0, 0),
                    actualVsOb: this.computeVariance(0, 0),
                    actualVsLatest: this.computeVariance(0, 0),
                },
                rows: [],
                byMainType: [],
                byGlAccount: [],
            };
        }

        const txBounds = fiscalPeriodToDateRange(fiscalYear, upToMonth ?? 12);

        const [plans, inReviewRaw, transactions, mainTypes, categories] =
            await Promise.all([
                this.reportsRepo.findPlansWithLines({
                    fiscalYear,
                    divId: query?.divId,
                    deptId: effectiveDeptId,
                    costCenterId: query?.costCenterId,
                }),
                this.fetchInReviewPlansIfAllowed(
                    {
                        fiscalYear,
                        divId: query?.divId,
                        deptId: effectiveDeptId,
                        costCenterId: query?.costCenterId,
                    },
                    includeInReview,
                    actor,
                ),
                this.reportsRepo.findTransactionsForFiscalYear({
                    fiscalYear,
                    startDate: txBounds.startDate,
                    endDate: txBounds.endDate,
                    divId: query?.divId,
                    deptId: effectiveDeptId,
                    costCenterId: query?.costCenterId,
                    mainTypeCode: query?.mainTypeCode,
                    categoryId: query?.categoryId,
                    glAccountCode: query?.glAccountCode,
                }),
                this.reportsRepo.findAllMainTypes(),
                this.reportsRepo.findAllCategories(),
            ]);

        const mainTypeMap = new Map<string, BudgetMainType>(
            mainTypes.map((mt) => [mt.CODE, mt]),
        );
        const categoryMap = new Map<number, BudgetCategory>(
            categories.map((cat) => [cat.ID, cat]),
        );

        const allPlans: NormalizedPlan[] = [
            ...plans.map((p) => this.normalizeApprovedPlan(p)),
            ...inReviewRaw.map((p) => this.normalizeInReviewPlan(p)),
        ];

        // Pick winning plan per (costCenterId, cycleType)
        const byCcCycle = new Map<string, NormalizedPlan[]>();
        for (const plan of allPlans) {
            if (query?.cycleType && plan.cycleType !== query.cycleType) {
                continue;
            }
            const key = `${plan.costCenterId}::${plan.cycleType}`;
            const list = byCcCycle.get(key) ?? [];
            list.push(plan);
            byCcCycle.set(key, list);
        }

        const winningByCcCycle: NormalizedPlan[] = [];
        for (const candidates of byCcCycle.values()) {
            const winner = this.pickWinnerPlan(candidates);
            if (winner) {
                winningByCcCycle.push(winner);
            }
        }

        const pendingApprovalCount = winningByCcCycle.filter(
            (p) => p.isPendingApproval,
        ).length;

        interface VarianceAcc {
            divId: string | null;
            deptId: string | null;
            costCenterId: string;
            categoryId: number;
            hasOb: boolean;
            hasMyr: boolean;
            hasFyr: boolean;
            obPendingApproval: boolean;
            myrPendingApproval: boolean;
            fyrPendingApproval: boolean;
            obBudgetThb: number;
            myrBudgetThb: number;
            fyrBudgetThb: number;
            committedThb: number;
            actualThb: number;
        }

        const accMap = new Map<string, VarianceAcc>();
        const getOrCreateAcc = (
            costCenterId: string,
            categoryId: number,
            divId: string | null,
            deptId: string | null,
        ): VarianceAcc => {
            const key = `${costCenterId}::${categoryId}`;
            let acc = accMap.get(key);
            if (!acc) {
                acc = {
                    divId,
                    deptId,
                    costCenterId,
                    categoryId,
                    hasOb: false,
                    hasMyr: false,
                    hasFyr: false,
                    obPendingApproval: false,
                    myrPendingApproval: false,
                    fyrPendingApproval: false,
                    obBudgetThb: 0,
                    myrBudgetThb: 0,
                    fyrBudgetThb: 0,
                    committedThb: 0,
                    actualThb: 0,
                };
                accMap.set(key, acc);
            }
            return acc;
        };

        for (const plan of winningByCcCycle) {
            const linesByCat = new Map<number, NormalizedLine[]>();
            for (const line of plan.lines) {
                if (line.targetYear !== fiscalYear) {
                    continue;
                }
                const cat = categoryMap.get(line.categoryId);
                if (
                    !this.matchesCategoryFilters(
                        cat,
                        line.categoryId,
                        query ?? {},
                    )
                ) {
                    continue;
                }
                const list = linesByCat.get(line.categoryId) ?? [];
                list.push(line);
                linesByCat.set(line.categoryId, list);
            }

            for (const [categoryId, catLines] of linesByCat.entries()) {
                const acc = getOrCreateAcc(
                    plan.costCenterId,
                    categoryId,
                    plan.divId,
                    plan.deptId,
                );
                const amount = this.sumYearLines(catLines, upToMonth);

                if (plan.cycleType === BudgetCycleType.OB) {
                    acc.hasOb = true;
                    acc.obBudgetThb = roundThb(acc.obBudgetThb + amount);
                    if (plan.isPendingApproval) {
                        acc.obPendingApproval = true;
                    }
                } else if (plan.cycleType === BudgetCycleType.MYR) {
                    acc.hasMyr = true;
                    acc.myrBudgetThb = roundThb(acc.myrBudgetThb + amount);
                    if (plan.isPendingApproval) {
                        acc.myrPendingApproval = true;
                    }
                } else if (plan.cycleType === BudgetCycleType.FYR) {
                    acc.hasFyr = true;
                    acc.fyrBudgetThb = roundThb(acc.fyrBudgetThb + amount);
                    if (plan.isPendingApproval) {
                        acc.fyrPendingApproval = true;
                    }
                }
            }
        }

        for (const tx of transactions) {
            const line = tx.budgetLine;
            const plan = line?.plan;
            if (!line || !plan) {
                continue;
            }
            const cat = line.category ?? categoryMap.get(line.CATEGORY_ID);
            if (
                !this.matchesCategoryFilters(
                    cat,
                    line.CATEGORY_ID,
                    query ?? {},
                )
            ) {
                continue;
            }

            const period = calendarDateToFiscalPeriod(
                this.toIsoDateString(tx.TX_DATE),
            );
            if (
                period.fiscalYear !== fiscalYear ||
                (upToMonth !== null && period.fiscalMonth > upToMonth)
            ) {
                continue;
            }

            const acc = getOrCreateAcc(
                plan.COST_CENTER_ID,
                line.CATEGORY_ID,
                plan.DIV_ID,
                plan.DEPT_ID,
            );
            const amt = roundThb(Number(tx.AMOUNT_THB ?? 0));
            if (tx.TX_TYPE === BudgetTxType.COMMITMENT) {
                acc.committedThb = roundThb(acc.committedThb + amt);
            } else if (tx.TX_TYPE === BudgetTxType.ACTUAL) {
                acc.actualThb = roundThb(acc.actualThb + amt);
            }
        }

        const rows: VarianceReportRow[] = Array.from(accMap.values())
            .map((acc) => {
                const cat = categoryMap.get(acc.categoryId);
                const mainTypeCode = cat?.MAIN_TYPE_CODE ?? '';
                const mt = mainTypeMap.get(mainTypeCode);
                const latestBudgetThb = acc.hasFyr
                    ? acc.fyrBudgetThb
                    : acc.hasMyr
                      ? acc.myrBudgetThb
                      : acc.obBudgetThb;
                const pendingCycles: BudgetCycleType[] = [];
                if (acc.obPendingApproval) pendingCycles.push(BudgetCycleType.OB);
                if (acc.myrPendingApproval)
                    pendingCycles.push(BudgetCycleType.MYR);
                if (acc.fyrPendingApproval)
                    pendingCycles.push(BudgetCycleType.FYR);
                const isPendingApproval = pendingCycles.length > 0;

                return {
                    divId: acc.divId,
                    deptId: acc.deptId,
                    costCenterId: acc.costCenterId,
                    mainTypeCode,
                    mainTypeNameTh: mt?.NAME_TH ?? mainTypeCode,
                    mainTypeNameEn: mt?.NAME_EN ?? null,
                    categoryId: acc.categoryId,
                    categoryCode: cat?.CODE ?? `CAT-${acc.categoryId}`,
                    categoryNameTh:
                        cat?.NAME_TH ?? `Category #${acc.categoryId}`,
                    categoryNameEn: cat?.NAME_EN ?? null,
                    glAccountCode: cat?.GL_ACCOUNT_CODE ?? null,
                    hasOb: acc.hasOb,
                    hasMyr: acc.hasMyr,
                    hasFyr: acc.hasFyr,
                    obPendingApproval: acc.obPendingApproval,
                    myrPendingApproval: acc.myrPendingApproval,
                    fyrPendingApproval: acc.fyrPendingApproval,
                    isPendingApproval,
                    statusLabel: isPendingApproval
                        ? PENDING_APPROVAL_LABEL
                        : APPROVED_STATUS_LABEL,
                    pendingCycles,
                    obBudgetThb: acc.obBudgetThb,
                    myrBudgetThb: acc.myrBudgetThb,
                    fyrBudgetThb: acc.fyrBudgetThb,
                    latestBudgetThb,
                    committedThb: acc.committedThb,
                    actualThb: acc.actualThb,
                    myrVsOb: this.computeVariance(
                        acc.obBudgetThb,
                        acc.myrBudgetThb,
                    ),
                    fyrVsMyr: this.computeVariance(
                        acc.myrBudgetThb,
                        acc.fyrBudgetThb,
                    ),
                    fyrVsOb: this.computeVariance(
                        acc.obBudgetThb,
                        acc.fyrBudgetThb,
                    ),
                    actualVsOb: this.computeVariance(
                        acc.obBudgetThb,
                        acc.actualThb,
                    ),
                    actualVsLatest: this.computeVariance(
                        latestBudgetThb,
                        acc.actualThb,
                    ),
                };
            })
            .sort(
                (a, b) =>
                    a.mainTypeCode.localeCompare(b.mainTypeCode) ||
                    a.categoryCode.localeCompare(b.categoryCode) ||
                    a.costCenterId.localeCompare(b.costCenterId),
            );

        const totalNums = rows.reduce(
            (acc, r) => ({
                obBudgetThb: roundThb(acc.obBudgetThb + r.obBudgetThb),
                myrBudgetThb: roundThb(acc.myrBudgetThb + r.myrBudgetThb),
                fyrBudgetThb: roundThb(acc.fyrBudgetThb + r.fyrBudgetThb),
                latestBudgetThb: roundThb(
                    acc.latestBudgetThb + r.latestBudgetThb,
                ),
                committedThb: roundThb(acc.committedThb + r.committedThb),
                actualThb: roundThb(acc.actualThb + r.actualThb),
            }),
            {
                obBudgetThb: 0,
                myrBudgetThb: 0,
                fyrBudgetThb: 0,
                latestBudgetThb: 0,
                committedThb: 0,
                actualThb: 0,
            },
        );

        const totals = {
            ...totalNums,
            myrVsOb: this.computeVariance(
                totalNums.obBudgetThb,
                totalNums.myrBudgetThb,
            ),
            fyrVsMyr: this.computeVariance(
                totalNums.myrBudgetThb,
                totalNums.fyrBudgetThb,
            ),
            fyrVsOb: this.computeVariance(
                totalNums.obBudgetThb,
                totalNums.fyrBudgetThb,
            ),
            actualVsOb: this.computeVariance(
                totalNums.obBudgetThb,
                totalNums.actualThb,
            ),
            actualVsLatest: this.computeVariance(
                totalNums.latestBudgetThb,
                totalNums.actualThb,
            ),
        };

        const byMainTypeMap = new Map<
            string,
            {
                mainTypeCode: string;
                nameTh: string;
                nameEn: string | null;
                obBudgetThb: number;
                myrBudgetThb: number;
                fyrBudgetThb: number;
                latestBudgetThb: number;
                committedThb: number;
                actualThb: number;
            }
        >();

        for (const r of rows) {
            const mt = mainTypeMap.get(r.mainTypeCode);
            const item = byMainTypeMap.get(r.mainTypeCode) ?? {
                mainTypeCode: r.mainTypeCode,
                nameTh: mt?.NAME_TH ?? r.mainTypeNameTh,
                nameEn: mt?.NAME_EN ?? r.mainTypeNameEn,
                obBudgetThb: 0,
                myrBudgetThb: 0,
                fyrBudgetThb: 0,
                latestBudgetThb: 0,
                committedThb: 0,
                actualThb: 0,
            };
            item.obBudgetThb = roundThb(item.obBudgetThb + r.obBudgetThb);
            item.myrBudgetThb = roundThb(item.myrBudgetThb + r.myrBudgetThb);
            item.fyrBudgetThb = roundThb(item.fyrBudgetThb + r.fyrBudgetThb);
            item.latestBudgetThb = roundThb(
                item.latestBudgetThb + r.latestBudgetThb,
            );
            item.committedThb = roundThb(item.committedThb + r.committedThb);
            item.actualThb = roundThb(item.actualThb + r.actualThb);
            byMainTypeMap.set(r.mainTypeCode, item);
        }

        const byMainType = Array.from(byMainTypeMap.values())
            .sort((a, b) => a.mainTypeCode.localeCompare(b.mainTypeCode))
            .map((item) => ({
                ...item,
                myrVsOb: this.computeVariance(
                    item.obBudgetThb,
                    item.myrBudgetThb,
                ),
                fyrVsMyr: this.computeVariance(
                    item.myrBudgetThb,
                    item.fyrBudgetThb,
                ),
                fyrVsOb: this.computeVariance(
                    item.obBudgetThb,
                    item.fyrBudgetThb,
                ),
                actualVsOb: this.computeVariance(
                    item.obBudgetThb,
                    item.actualThb,
                ),
                actualVsLatest: this.computeVariance(
                    item.latestBudgetThb,
                    item.actualThb,
                ),
            }));

        const byGlMap = new Map<
            string,
            {
                glAccountCode: string;
                obBudgetThb: number;
                myrBudgetThb: number;
                fyrBudgetThb: number;
                latestBudgetThb: number;
                committedThb: number;
                actualThb: number;
            }
        >();

        for (const r of rows) {
            const gl = r.glAccountCode ?? 'UNMAPPED';
            const item = byGlMap.get(gl) ?? {
                glAccountCode: gl,
                obBudgetThb: 0,
                myrBudgetThb: 0,
                fyrBudgetThb: 0,
                latestBudgetThb: 0,
                committedThb: 0,
                actualThb: 0,
            };
            item.obBudgetThb = roundThb(item.obBudgetThb + r.obBudgetThb);
            item.myrBudgetThb = roundThb(item.myrBudgetThb + r.myrBudgetThb);
            item.fyrBudgetThb = roundThb(item.fyrBudgetThb + r.fyrBudgetThb);
            item.latestBudgetThb = roundThb(
                item.latestBudgetThb + r.latestBudgetThb,
            );
            item.committedThb = roundThb(item.committedThb + r.committedThb);
            item.actualThb = roundThb(item.actualThb + r.actualThb);
            byGlMap.set(gl, item);
        }

        const byGlAccount = Array.from(byGlMap.values())
            .sort((a, b) => a.glAccountCode.localeCompare(b.glAccountCode))
            .map((item) => ({
                ...item,
                myrVsOb: this.computeVariance(
                    item.obBudgetThb,
                    item.myrBudgetThb,
                ),
                fyrVsMyr: this.computeVariance(
                    item.myrBudgetThb,
                    item.fyrBudgetThb,
                ),
                fyrVsOb: this.computeVariance(
                    item.obBudgetThb,
                    item.fyrBudgetThb,
                ),
                actualVsOb: this.computeVariance(
                    item.obBudgetThb,
                    item.actualThb,
                ),
                actualVsLatest: this.computeVariance(
                    item.latestBudgetThb,
                    item.actualThb,
                ),
            }));

        return {
            fiscalYear,
            upToMonth,
            includeInReview,
            pendingApprovalCount,
            totals,
            rows,
            byMainType,
            byGlAccount,
        };
    }

    // ─── Report 3: 5-Year Budget Plan Overview (Y0..Y4) ────────────────────────

    async getFiveYearReport(
        query: FiveYearReportQueryDto | undefined,
        actor: BudgetActor,
    ): Promise<FiveYearReportResponse> {
        const includeInReview = this.resolveReportVisibility(
            query?.includeInReview,
            actor,
        );
        const { effectiveDeptId, noAccessScope } = this.resolveScopedDeptFilter(
            query?.deptId,
            actor,
        );

        const cycles = await this.reportsRepo.findAllCycles(query?.fiscalYear);
        const baseFiscalYear = this.resolveFiscalYear(query?.fiscalYear, cycles);

        const defaultHorizon = {
            Y0: baseFiscalYear,
            Y1: baseFiscalYear + 1,
            Y2: baseFiscalYear + 2,
            Y3: baseFiscalYear + 3,
            Y4: baseFiscalYear + 4,
        };

        if (noAccessScope) {
            return {
                baseFiscalYear,
                horizon: defaultHorizon,
                cycleTypeFilter: query?.cycleType ?? null,
                includeInReview,
                pendingApprovalCount: 0,
                totals: {
                    Y0: 0,
                    Y1: 0,
                    Y2: 0,
                    Y3: 0,
                    Y4: 0,
                    fiveYearTotalThb: 0,
                    approvedTotalThb: 0,
                    pendingApprovalTotalThb: 0,
                },
                rows: [],
                byDivision: [],
                byDepartment: [],
                byMainType: [],
            };
        }

        const [plans, inReviewRaw, mainTypes, categories] = await Promise.all([
            this.reportsRepo.findPlansWithLines({
                fiscalYear: baseFiscalYear,
                cycleType: query?.cycleType,
                divId: query?.divId,
                deptId: effectiveDeptId,
                costCenterId: query?.costCenterId,
            }),
            this.fetchInReviewPlansIfAllowed(
                {
                    fiscalYear: baseFiscalYear,
                    cycleType: query?.cycleType,
                    divId: query?.divId,
                    deptId: effectiveDeptId,
                    costCenterId: query?.costCenterId,
                },
                includeInReview,
                actor,
            ),
            this.reportsRepo.findAllMainTypes(),
            this.reportsRepo.findAllCategories(),
        ]);

        const mainTypeMap = new Map<string, BudgetMainType>(
            mainTypes.map((mt) => [mt.CODE, mt]),
        );
        const categoryMap = new Map<number, BudgetCategory>(
            categories.map((cat) => [cat.ID, cat]),
        );

        const allPlans: NormalizedPlan[] = [
            ...plans.map((p) => this.normalizeApprovedPlan(p)),
            ...inReviewRaw.map((p) => this.normalizeInReviewPlan(p)),
        ];

        const hasPriorYearLines = allPlans.some((p) =>
            p.lines.some((l) => l.targetYear === baseFiscalYear - 1),
        );
        const hasPlus4Lines = allPlans.some((p) =>
            p.lines.some((l) => l.targetYear === baseFiscalYear + 4),
        );

        const y0 =
            query?.cycleType === BudgetCycleType.OB &&
            hasPriorYearLines &&
            !hasPlus4Lines
                ? baseFiscalYear - 1
                : baseFiscalYear;

        const horizon = {
            Y0: y0,
            Y1: y0 + 1,
            Y2: y0 + 2,
            Y3: y0 + 3,
            Y4: y0 + 4,
        };
        const horizonYears = [
            horizon.Y0,
            horizon.Y1,
            horizon.Y2,
            horizon.Y3,
            horizon.Y4,
        ];

        const effectivePlans = this.selectEffectiveNormalizedPlans(
            plans.map((p) => this.normalizeApprovedPlan(p)),
            inReviewRaw.map((p) => this.normalizeInReviewPlan(p)),
            query?.cycleType,
        );

        // Fallback outer years from OB if effective plan is MYR/FYR (which only edits Y0)
        const obPlansByCc = new Map<string, NormalizedPlan>();
        if (!query?.cycleType) {
            const obCandidatesByCc = new Map<string, NormalizedPlan[]>();
            for (const p of allPlans) {
                if (p.cycleType !== BudgetCycleType.OB) continue;
                const list = obCandidatesByCc.get(p.costCenterId) ?? [];
                list.push(p);
                obCandidatesByCc.set(p.costCenterId, list);
            }
            for (const [cc, candidates] of obCandidatesByCc.entries()) {
                const winner = this.pickWinnerPlan(candidates);
                if (winner) {
                    obPlansByCc.set(cc, winner);
                }
            }
        }

        const pendingApprovalCount = effectivePlans.filter(
            (p) => p.isPendingApproval,
        ).length;

        interface FiveYearAcc {
            divId: string | null;
            deptId: string | null;
            costCenterId: string;
            mainTypeCode: string;
            cycleType: BudgetCycleType | null;
            isPendingApproval: boolean;
            approvedTotalThb: number;
            pendingApprovalTotalThb: number;
            years: [number, number, number, number, number];
        }

        const accMap = new Map<string, FiveYearAcc>();

        const addPlanLinesToAcc = (
            plan: NormalizedPlan,
            onlyYears?: Set<number>,
        ) => {
            // Group lines by (categoryId, targetYear) so monthly lines override annual reference rows
            const grouped = new Map<string, NormalizedLine[]>();
            for (const line of plan.lines) {
                if (!horizonYears.includes(line.targetYear)) {
                    continue;
                }
                if (onlyYears && !onlyYears.has(line.targetYear)) {
                    continue;
                }
                const cat = categoryMap.get(line.categoryId);
                if (
                    !this.matchesCategoryFilters(
                        cat,
                        line.categoryId,
                        query ?? {},
                    )
                ) {
                    continue;
                }
                const key = `${line.categoryId}::${line.targetYear}`;
                const list = grouped.get(key) ?? [];
                list.push(line);
                grouped.set(key, list);
            }

            for (const catYearLines of grouped.values()) {
                const sample = catYearLines[0];
                const cat = categoryMap.get(sample.categoryId);
                const mainTypeCode = cat?.MAIN_TYPE_CODE ?? '';
                const yearIdx = horizonYears.indexOf(sample.targetYear);
                if (yearIdx < 0) continue;

                const amount = this.sumYearLines(catYearLines, null);
                const accKey = `${plan.costCenterId}::${mainTypeCode}`;
                const acc = accMap.get(accKey) ?? {
                    divId: plan.divId,
                    deptId: plan.deptId,
                    costCenterId: plan.costCenterId,
                    mainTypeCode,
                    cycleType: plan.cycleType,
                    isPendingApproval: false,
                    approvedTotalThb: 0,
                    pendingApprovalTotalThb: 0,
                    years: [0, 0, 0, 0, 0],
                };

                acc.years[yearIdx] = roundThb(acc.years[yearIdx] + amount);
                if (plan.isPendingApproval) {
                    acc.isPendingApproval = true;
                    acc.pendingApprovalTotalThb = roundThb(
                        acc.pendingApprovalTotalThb + amount,
                    );
                } else {
                    acc.approvedTotalThb = roundThb(
                        acc.approvedTotalThb + amount,
                    );
                }
                accMap.set(accKey, acc);
            }
        };

        for (const plan of effectivePlans) {
            const presentYears = new Set(
                plan.lines
                    .filter((l) => horizonYears.includes(l.targetYear))
                    .map((l) => l.targetYear),
            );
            addPlanLinesToAcc(plan);

            if (plan.cycleType !== BudgetCycleType.OB && !query?.cycleType) {
                const obFallback = obPlansByCc.get(plan.costCenterId);
                if (obFallback) {
                    const missingOuterYears = new Set(
                        horizonYears.filter(
                            (y) => y > baseFiscalYear && !presentYears.has(y),
                        ),
                    );
                    if (missingOuterYears.size > 0) {
                        addPlanLinesToAcc(obFallback, missingOuterYears);
                    }
                }
            }
        }

        const rows: FiveYearReportRow[] = Array.from(accMap.values())
            .map((acc) => {
                const mt = mainTypeMap.get(acc.mainTypeCode);
                const [Y0, Y1, Y2, Y3, Y4] = acc.years;
                return {
                    divId: acc.divId,
                    deptId: acc.deptId,
                    costCenterId: acc.costCenterId,
                    mainTypeCode: acc.mainTypeCode,
                    mainTypeNameTh: mt?.NAME_TH ?? acc.mainTypeCode,
                    mainTypeNameEn: mt?.NAME_EN ?? null,
                    cycleType: acc.cycleType,
                    isPendingApproval: acc.isPendingApproval,
                    statusLabel: acc.isPendingApproval
                        ? PENDING_APPROVAL_LABEL
                        : APPROVED_STATUS_LABEL,
                    Y0,
                    Y1,
                    Y2,
                    Y3,
                    Y4,
                    fiveYearTotalThb: roundThb(Y0 + Y1 + Y2 + Y3 + Y4),
                    approvedTotalThb: acc.approvedTotalThb,
                    pendingApprovalTotalThb: acc.pendingApprovalTotalThb,
                };
            })
            .sort(
                (a, b) =>
                    (a.divId ?? '').localeCompare(b.divId ?? '') ||
                    (a.deptId ?? '').localeCompare(b.deptId ?? '') ||
                    a.costCenterId.localeCompare(b.costCenterId) ||
                    a.mainTypeCode.localeCompare(b.mainTypeCode),
            );

        const totals = rows.reduce(
            (acc, r) => ({
                Y0: roundThb(acc.Y0 + r.Y0),
                Y1: roundThb(acc.Y1 + r.Y1),
                Y2: roundThb(acc.Y2 + r.Y2),
                Y3: roundThb(acc.Y3 + r.Y3),
                Y4: roundThb(acc.Y4 + r.Y4),
                fiveYearTotalThb: roundThb(
                    acc.fiveYearTotalThb + r.fiveYearTotalThb,
                ),
                approvedTotalThb: roundThb(
                    acc.approvedTotalThb + r.approvedTotalThb,
                ),
                pendingApprovalTotalThb: roundThb(
                    acc.pendingApprovalTotalThb + r.pendingApprovalTotalThb,
                ),
            }),
            {
                Y0: 0,
                Y1: 0,
                Y2: 0,
                Y3: 0,
                Y4: 0,
                fiveYearTotalThb: 0,
                approvedTotalThb: 0,
                pendingApprovalTotalThb: 0,
            },
        );

        const byDivision = this.rollupFiveYear(rows, (r) => r.divId ?? 'UNASSIGNED').map(
            (item) => ({
                divId: item.key,
                ...item.values,
                isPendingApproval: item.isPendingApproval,
                statusLabel: item.isPendingApproval
                    ? PENDING_APPROVAL_LABEL
                    : APPROVED_STATUS_LABEL,
            }),
        );

        const deptMeta = new Map<string, string | null>();
        for (const r of rows) {
            deptMeta.set(r.deptId ?? 'UNASSIGNED', r.divId);
        }
        const byDepartment = this.rollupFiveYear(
            rows,
            (r) => r.deptId ?? 'UNASSIGNED',
        ).map((item) => ({
            divId: deptMeta.get(item.key) ?? null,
            deptId: item.key,
            ...item.values,
            isPendingApproval: item.isPendingApproval,
            statusLabel: item.isPendingApproval
                ? PENDING_APPROVAL_LABEL
                : APPROVED_STATUS_LABEL,
        }));

        const byMainType = this.rollupFiveYear(rows, (r) => r.mainTypeCode).map(
            (item) => {
                const mt = mainTypeMap.get(item.key);
                return {
                    mainTypeCode: item.key,
                    nameTh: mt?.NAME_TH ?? item.key,
                    nameEn: mt?.NAME_EN ?? null,
                    ...item.values,
                    isPendingApproval: item.isPendingApproval,
                    statusLabel: item.isPendingApproval
                        ? PENDING_APPROVAL_LABEL
                        : APPROVED_STATUS_LABEL,
                };
            },
        );

        return {
            baseFiscalYear,
            horizon,
            cycleTypeFilter: query?.cycleType ?? null,
            includeInReview,
            pendingApprovalCount,
            totals,
            rows,
            byDivision,
            byDepartment,
            byMainType,
        };
    }

    // ─── Report 4: Shared Pool Usage ───────────────────────────────────────────

    async getSharedPoolUsageReport(
        query: SharedPoolUsageReportQueryDto | undefined,
        actor: BudgetActor,
    ): Promise<SharedPoolUsageReportResponse> {
        const includeInReview = this.resolveReportVisibility(
            query?.includeInReview,
            actor,
        );

        const isScopedDept = !actor.isAccounting && !actor.isManagement;
        if (
            isScopedDept &&
            query?.consumerDeptId?.trim() &&
            query.consumerDeptId.trim() !== actor.deptId
        ) {
            throw new ForbiddenException(
                `Department users can only filter consumerDeptId for their own department (${actor.deptId ?? 'unassigned'})`,
            );
        }

        const categories = await this.reportsRepo.findSharedPoolCategories({
            mainTypeCode: query?.mainTypeCode,
            categoryId: query?.categoryId,
            ownerDeptId: query?.ownerDeptId,
            includeInactive: query?.includeInactive,
        });

        if (!categories.length) {
            return {
                fiscalYear: query?.fiscalYear ?? null,
                cycleTypeFilter: query?.cycleType ?? null,
                includeInReview,
                pendingApprovalCount: 0,
                summary: {
                    poolCount: 0,
                    totalBudgetThb: 0,
                    approvedBudgetThb: 0,
                    pendingApprovalBudgetThb: 0,
                    totalCommittedThb: 0,
                    totalActualThb: 0,
                    totalUsedThb: 0,
                    totalAvailableThb: 0,
                    utilizationPct: 0,
                },
                pools: [],
                consumers: [],
                byDivision: [],
                byDepartment: [],
            };
        }

        const categoryIds = categories.map((c) => c.ID);

        const [approvedLines, inReviewRaw, allPoolTransactions] =
            await Promise.all([
                this.reportsRepo.findPoolBudgetLines({
                    categoryIds,
                    fiscalYear: query?.fiscalYear,
                    cycleType: query?.cycleType,
                }),
                this.fetchInReviewPlansIfAllowed(
                    {
                        fiscalYear: query?.fiscalYear,
                        cycleType: query?.cycleType,
                        categoryIds,
                    },
                    includeInReview,
                    actor,
                ),
                this.reportsRepo.findSharedPoolTransactions(
                    isScopedDept
                        ? {
                              categoryIds,
                              fiscalYear: query?.fiscalYear,
                          }
                        : {
                              categoryIds,
                              fiscalYear: query?.fiscalYear,
                              consumerDivId: query?.consumerDivId,
                              consumerDeptId: query?.consumerDeptId,
                              consumerCostCenterId: query?.consumerCostCenterId,
                          },
                ),
            ]);

        // Reconstruct normalized plans for pool lines so approved + in-review merge identically
        const approvedByPlanId = new Map<number, NormalizedPlan>();
        for (const line of approvedLines) {
            const plan = line.plan;
            if (!plan) continue;
            let norm = approvedByPlanId.get(plan.ID);
            if (!norm) {
                norm = {
                    id: plan.ID,
                    fiscalYear: plan.FISCAL_YEAR,
                    cycleType: plan.cycle?.CYCLE_TYPE ?? plan.CYCLE_TYPE,
                    divId: plan.DIV_ID,
                    deptId: plan.DEPT_ID,
                    costCenterId: plan.COST_CENTER_ID,
                    versionNo: plan.VERSION_NO,
                    isSnapshot: Boolean(plan.IS_SNAPSHOT),
                    isPendingApproval: false,
                    statusLabel: APPROVED_STATUS_LABEL,
                    lines: [],
                };
                approvedByPlanId.set(plan.ID, norm);
            }
            norm.lines.push({
                categoryId: line.CATEGORY_ID,
                targetYear: line.TARGET_YEAR,
                fiscalMonth: line.FISCAL_MONTH,
                amountThb: roundThb(Number(line.AMOUNT_THB ?? 0)),
                paymentOffsetMonths: Number(line.PAYMENT_OFFSET_MONTHS ?? 0),
                paymentPlans: [],
            });
        }

        const relevantInReview = inReviewRaw.filter((p) =>
            (p.lines ?? []).some((l) => categoryIds.includes(l.categoryId)),
        );

        const effectivePoolPlans = this.selectEffectiveNormalizedPlans(
            Array.from(approvedByPlanId.values()),
            relevantInReview.map((p) => this.normalizeInReviewPlan(p)),
            query?.cycleType,
        );

        const pendingApprovalCount = effectivePoolPlans.filter(
            (p) => p.isPendingApproval,
        ).length;

        const budgetByCat = new Map<
            number,
            { approved: number; pending: number; isPendingApproval: boolean }
        >();

        for (const plan of effectivePoolPlans) {
            const linesByCat = new Map<number, NormalizedLine[]>();
            for (const line of plan.lines) {
                if (
                    line.targetYear !== plan.fiscalYear ||
                    !categoryIds.includes(line.categoryId)
                ) {
                    continue;
                }
                const list = linesByCat.get(line.categoryId) ?? [];
                list.push(line);
                linesByCat.set(line.categoryId, list);
            }

            for (const [catId, catLines] of linesByCat.entries()) {
                const amount = this.sumYearLines(catLines, null);
                const cur = budgetByCat.get(catId) ?? {
                    approved: 0,
                    pending: 0,
                    isPendingApproval: false,
                };
                if (plan.isPendingApproval) {
                    cur.pending = roundThb(cur.pending + amount);
                    cur.isPendingApproval = true;
                } else {
                    cur.approved = roundThb(cur.approved + amount);
                }
                budgetByCat.set(catId, cur);
            }
        }

        const catMap = new Map<number, BudgetCategory>(
            categories.map((c) => [c.ID, c]),
        );

        // Pool-wide totals (needed for accurate pool available balance even for Dept users)
        const poolUsageTotals = new Map<
            number,
            { committed: number; actual: number }
        >();
        // Consumer breakdown (scoped to actor.deptId for Department users)
        const consumerMap = new Map<
            string,
            {
                categoryId: number;
                consumerDivId: string | null;
                consumerDeptId: string | null;
                consumerCostCenterId: string;
                committedThb: number;
                actualThb: number;
                txCount: number;
                lastTxDate: string | null;
            }
        >();

        for (const tx of allPoolTransactions) {
            const catId = tx.budgetLine?.CATEGORY_ID;
            if (!catId) continue;

            const amt = roundThb(Number(tx.AMOUNT_THB ?? 0));
            const poolTotals = poolUsageTotals.get(catId) ?? {
                committed: 0,
                actual: 0,
            };
            if (tx.TX_TYPE === BudgetTxType.COMMITMENT) {
                poolTotals.committed = roundThb(poolTotals.committed + amt);
            } else if (tx.TX_TYPE === BudgetTxType.ACTUAL) {
                poolTotals.actual = roundThb(poolTotals.actual + amt);
            }
            poolUsageTotals.set(catId, poolTotals);

            // RBAC privacy: Department users only see their own department's consumer detail rows
            if (isScopedDept) {
                if (!actor.deptId || tx.CONSUMER_DEPT_ID !== actor.deptId) {
                    continue;
                }
                if (
                    query?.consumerDivId?.trim() &&
                    tx.CONSUMER_DIV_ID !== query.consumerDivId.trim()
                ) {
                    continue;
                }
                if (
                    query?.consumerCostCenterId?.trim() &&
                    tx.CONSUMER_COST_CENTER_ID !==
                        query.consumerCostCenterId.trim()
                ) {
                    continue;
                }
            }

            const cKey = `${catId}::${tx.CONSUMER_DIV_ID ?? ''}::${tx.CONSUMER_DEPT_ID ?? ''}::${tx.CONSUMER_COST_CENTER_ID}`;
            const cEntry = consumerMap.get(cKey) ?? {
                categoryId: catId,
                consumerDivId: tx.CONSUMER_DIV_ID ?? null,
                consumerDeptId: tx.CONSUMER_DEPT_ID ?? null,
                consumerCostCenterId: tx.CONSUMER_COST_CENTER_ID,
                committedThb: 0,
                actualThb: 0,
                txCount: 0,
                lastTxDate: null,
            };
            if (tx.TX_TYPE === BudgetTxType.COMMITMENT) {
                cEntry.committedThb = roundThb(cEntry.committedThb + amt);
            } else if (tx.TX_TYPE === BudgetTxType.ACTUAL) {
                cEntry.actualThb = roundThb(cEntry.actualThb + amt);
            }
            cEntry.txCount += 1;
            const isoDate = this.toIsoDateString(tx.TX_DATE);
            if (!cEntry.lastTxDate || isoDate > cEntry.lastTxDate) {
                cEntry.lastTxDate = isoDate;
            }
            consumerMap.set(cKey, cEntry);
        }

        const allConsumers: SharedPoolUsageConsumerItem[] = [];
        const pools: SharedPoolUsagePoolItem[] = categories.map((cat) => {
            const b = budgetByCat.get(cat.ID) ?? {
                approved: 0,
                pending: 0,
                isPendingApproval: false,
            };
            const approvedBudgetThb = roundThb(b.approved);
            const pendingApprovalBudgetThb = roundThb(b.pending);
            const totalBudgetThb = roundThb(
                approvedBudgetThb + pendingApprovalBudgetThb,
            );

            const poolTotals = poolUsageTotals.get(cat.ID) ?? {
                committed: 0,
                actual: 0,
            };
            const poolCommitted = roundThb(poolTotals.committed);
            const poolActual = roundThb(poolTotals.actual);
            const poolTotalUsed = roundThb(poolCommitted + poolActual);
            const availableThb = roundThb(totalBudgetThb - poolTotalUsed);

            const catConsumersRaw = Array.from(consumerMap.values()).filter(
                (c) => c.categoryId === cat.ID,
            );
            const poolConsumers: SharedPoolUsageConsumerItem[] = catConsumersRaw
                .map((c) => {
                    const totalUsedThb = roundThb(c.committedThb + c.actualThb);
                    return {
                        categoryId: cat.ID,
                        categoryCode: cat.CODE,
                        categoryNameTh: cat.NAME_TH,
                        consumerDivId: c.consumerDivId,
                        consumerDeptId: c.consumerDeptId,
                        consumerCostCenterId: c.consumerCostCenterId,
                        committedThb: c.committedThb,
                        actualThb: c.actualThb,
                        totalUsedThb,
                        shareOfPoolUsagePct:
                            poolTotalUsed > 0
                                ? roundThb((totalUsedThb / poolTotalUsed) * 100)
                                : 0,
                        txCount: c.txCount,
                        lastTxDate: c.lastTxDate,
                    };
                })
                .sort((a, bItem) => bItem.totalUsedThb - a.totalUsedThb);

            allConsumers.push(...poolConsumers);

            return {
                categoryId: cat.ID,
                mainTypeCode: cat.MAIN_TYPE_CODE,
                code: cat.CODE,
                nameTh: cat.NAME_TH,
                nameEn: cat.NAME_EN,
                ownerDeptId: cat.OWNER_DEPT_ID,
                glAccountCode: cat.GL_ACCOUNT_CODE,
                isActive: Boolean(cat.IS_ACTIVE),
                isPendingApproval: b.isPendingApproval,
                statusLabel: b.isPendingApproval
                    ? PENDING_APPROVAL_LABEL
                    : APPROVED_STATUS_LABEL,
                totalBudgetThb,
                approvedBudgetThb,
                pendingApprovalBudgetThb,
                committedThb: poolCommitted,
                actualThb: poolActual,
                totalUsedThb: poolTotalUsed,
                availableThb,
                utilizationPct: this.computeUtilizationPct(
                    poolTotalUsed,
                    totalBudgetThb,
                ),
                consumerCount: poolConsumers.length,
                consumers: poolConsumers,
            };
        });

        allConsumers.sort((a, b) => b.totalUsedThb - a.totalUsedThb);

        const summaryNums = pools.reduce(
            (acc, p) => ({
                totalBudgetThb: roundThb(acc.totalBudgetThb + p.totalBudgetThb),
                approvedBudgetThb: roundThb(
                    acc.approvedBudgetThb + p.approvedBudgetThb,
                ),
                pendingApprovalBudgetThb: roundThb(
                    acc.pendingApprovalBudgetThb + p.pendingApprovalBudgetThb,
                ),
                totalCommittedThb: roundThb(
                    acc.totalCommittedThb + p.committedThb,
                ),
                totalActualThb: roundThb(acc.totalActualThb + p.actualThb),
                totalUsedThb: roundThb(acc.totalUsedThb + p.totalUsedThb),
                totalAvailableThb: roundThb(
                    acc.totalAvailableThb + p.availableThb,
                ),
            }),
            {
                totalBudgetThb: 0,
                approvedBudgetThb: 0,
                pendingApprovalBudgetThb: 0,
                totalCommittedThb: 0,
                totalActualThb: 0,
                totalUsedThb: 0,
                totalAvailableThb: 0,
            },
        );

        const scopedGrandUsed = roundThb(
            allConsumers.reduce((sum, c) => sum + c.totalUsedThb, 0),
        );

        // Suppress unused variable warning while keeping catMap available
        void catMap;

        return {
            fiscalYear: query?.fiscalYear ?? null,
            cycleTypeFilter: query?.cycleType ?? null,
            includeInReview,
            pendingApprovalCount,
            summary: {
                poolCount: pools.length,
                ...summaryNums,
                utilizationPct: this.computeUtilizationPct(
                    summaryNums.totalUsedThb,
                    summaryNums.totalBudgetThb,
                ),
            },
            pools,
            consumers: allConsumers,
            byDivision: this.rollupPoolOrg(
                allConsumers,
                (c) => c.consumerDivId ?? 'UNASSIGNED',
                scopedGrandUsed,
            ),
            byDepartment: this.rollupPoolOrg(
                allConsumers,
                (c) => c.consumerDeptId ?? 'UNASSIGNED',
                scopedGrandUsed,
            ),
        };
    }

    // ─── Report 5: Cash Flow / Payment Plan (Accounting & Management ONLY) ─────

    async getCashFlowReport(
        query: CashFlowReportQueryDto | undefined,
        actor: BudgetActor,
    ): Promise<CashFlowReportResponse> {
        if (!actor.isAccounting && !actor.isManagement) {
            throw new ForbiddenException(
                'Cash Flow report is restricted to Accounting and Management roles',
            );
        }

        const includeInReview = this.resolveReportVisibility(
            query?.includeInReview,
            actor,
        );

        const [plans, inReviewRaw, categories] = await Promise.all([
            this.reportsRepo.findPlansWithLines(
                {
                    fiscalYear: query?.fiscalYear,
                    cycleType: query?.cycleType,
                    divId: query?.divId,
                    deptId: query?.deptId,
                    costCenterId: query?.costCenterId,
                },
                true,
            ),
            this.fetchInReviewPlansIfAllowed(
                {
                    fiscalYear: query?.fiscalYear,
                    cycleType: query?.cycleType,
                    divId: query?.divId,
                    deptId: query?.deptId,
                    costCenterId: query?.costCenterId,
                },
                includeInReview,
                actor,
            ),
            this.reportsRepo.findAllCategories(),
        ]);

        const categoryMap = new Map<number, BudgetCategory>(
            categories.map((cat) => [cat.ID, cat]),
        );

        const effectivePlans = this.selectEffectiveNormalizedPlans(
            plans.map((p) => this.normalizeApprovedPlan(p)),
            inReviewRaw.map((p) => this.normalizeInReviewPlan(p)),
            query?.cycleType,
        );

        const pendingApprovalCount = effectivePlans.filter(
            (p) => p.isPendingApproval,
        ).length;

        const monthMap = new Map<string, CashFlowMonthlyBucket>();
        const crossFyMap = new Map<
            number,
            {
                paymentFiscalYear: number;
                totalPaymentAmountThb: number;
                approvedAmountThb: number;
                pendingApprovalAmountThb: number;
                isPendingApproval: boolean;
            }
        >();
        const orgMap = new Map<
            string,
            {
                divId: string | null;
                deptId: string | null;
                costCenterId: string;
                totalPaymentAmountThb: number;
                approvedAmountThb: number;
                pendingApprovalAmountThb: number;
                isPendingApproval: boolean;
            }
        >();
        const glMap = new Map<
            string,
            {
                glAccountCode: string;
                totalPaymentAmountThb: number;
                approvedAmountThb: number;
                pendingApprovalAmountThb: number;
                isPendingApproval: boolean;
            }
        >();
        const catRollupMap = new Map<
            number,
            {
                categoryId: number;
                categoryCode: string;
                categoryNameTh: string;
                glAccountCode: string | null;
                totalPaymentAmountThb: number;
                approvedAmountThb: number;
                pendingApprovalAmountThb: number;
                isPendingApproval: boolean;
            }
        >();

        let totalPaymentAmountThb = 0;
        let approvedAmountThb = 0;
        let pendingApprovalAmountThb = 0;
        let manualOverrideAmountThb = 0;
        let autoCalculatedAmountThb = 0;

        for (const plan of effectivePlans) {
            for (const line of plan.lines) {
                const cat = categoryMap.get(line.categoryId);
                if (
                    !this.matchesCategoryFilters(
                        cat,
                        line.categoryId,
                        query ?? {},
                    )
                ) {
                    continue;
                }

                for (const pp of line.paymentPlans) {
                    if (
                        query?.paymentFiscalYear !== undefined &&
                        pp.paymentFiscalYear !== query.paymentFiscalYear
                    ) {
                        continue;
                    }

                    const amt = roundThb(pp.paymentAmountThb);
                    const pYear = pp.paymentFiscalYear;
                    const pMonth = pp.paymentFiscalMonth;
                    if (pMonth < 1 || pMonth > 12) continue;

                    const { calendarYear, calendarMonth } =
                        this.fiscalMonthToCalendar(pYear, pMonth);
                    const monthLabel = getFiscalMonthLabel(pMonth);
                    const yearMonthLabel = `FY${pYear}-M${String(pMonth).padStart(2, '0')} (${monthLabel} ${calendarYear})`;

                    totalPaymentAmountThb = roundThb(
                        totalPaymentAmountThb + amt,
                    );
                    if (plan.isPendingApproval) {
                        pendingApprovalAmountThb = roundThb(
                            pendingApprovalAmountThb + amt,
                        );
                    } else {
                        approvedAmountThb = roundThb(approvedAmountThb + amt);
                    }
                    if (pp.isManualOverride) {
                        manualOverrideAmountThb = roundThb(
                            manualOverrideAmountThb + amt,
                        );
                    } else {
                        autoCalculatedAmountThb = roundThb(
                            autoCalculatedAmountThb + amt,
                        );
                    }

                    const mKey = `${pYear}-${String(pMonth).padStart(2, '0')}`;
                    const mEntry = monthMap.get(mKey) ?? {
                        paymentFiscalYear: pYear,
                        paymentFiscalMonth: pMonth,
                        calendarYear,
                        calendarMonth,
                        monthLabel,
                        yearMonthLabel,
                        totalPaymentAmountThb: 0,
                        approvedAmountThb: 0,
                        pendingApprovalAmountThb: 0,
                        manualOverrideAmountThb: 0,
                        autoCalculatedAmountThb: 0,
                        lineCount: 0,
                        isPendingApproval: false,
                        statusLabel: APPROVED_STATUS_LABEL,
                    };
                    mEntry.totalPaymentAmountThb = roundThb(
                        mEntry.totalPaymentAmountThb + amt,
                    );
                    if (plan.isPendingApproval) {
                        mEntry.pendingApprovalAmountThb = roundThb(
                            mEntry.pendingApprovalAmountThb + amt,
                        );
                        mEntry.isPendingApproval = true;
                        mEntry.statusLabel = PENDING_APPROVAL_LABEL;
                    } else {
                        mEntry.approvedAmountThb = roundThb(
                            mEntry.approvedAmountThb + amt,
                        );
                    }
                    if (pp.isManualOverride) {
                        mEntry.manualOverrideAmountThb = roundThb(
                            mEntry.manualOverrideAmountThb + amt,
                        );
                    } else {
                        mEntry.autoCalculatedAmountThb = roundThb(
                            mEntry.autoCalculatedAmountThb + amt,
                        );
                    }
                    mEntry.lineCount += 1;
                    monthMap.set(mKey, mEntry);

                    const fyEntry = crossFyMap.get(pYear) ?? {
                        paymentFiscalYear: pYear,
                        totalPaymentAmountThb: 0,
                        approvedAmountThb: 0,
                        pendingApprovalAmountThb: 0,
                        isPendingApproval: false,
                    };
                    fyEntry.totalPaymentAmountThb = roundThb(
                        fyEntry.totalPaymentAmountThb + amt,
                    );
                    if (plan.isPendingApproval) {
                        fyEntry.pendingApprovalAmountThb = roundThb(
                            fyEntry.pendingApprovalAmountThb + amt,
                        );
                        fyEntry.isPendingApproval = true;
                    } else {
                        fyEntry.approvedAmountThb = roundThb(
                            fyEntry.approvedAmountThb + amt,
                        );
                    }
                    crossFyMap.set(pYear, fyEntry);

                    const orgKey = `${plan.divId ?? ''}::${plan.deptId ?? ''}::${plan.costCenterId}`;
                    const orgEntry = orgMap.get(orgKey) ?? {
                        divId: plan.divId,
                        deptId: plan.deptId,
                        costCenterId: plan.costCenterId,
                        totalPaymentAmountThb: 0,
                        approvedAmountThb: 0,
                        pendingApprovalAmountThb: 0,
                        isPendingApproval: false,
                    };
                    orgEntry.totalPaymentAmountThb = roundThb(
                        orgEntry.totalPaymentAmountThb + amt,
                    );
                    if (plan.isPendingApproval) {
                        orgEntry.pendingApprovalAmountThb = roundThb(
                            orgEntry.pendingApprovalAmountThb + amt,
                        );
                        orgEntry.isPendingApproval = true;
                    } else {
                        orgEntry.approvedAmountThb = roundThb(
                            orgEntry.approvedAmountThb + amt,
                        );
                    }
                    orgMap.set(orgKey, orgEntry);

                    const glKey = cat?.GL_ACCOUNT_CODE ?? 'UNMAPPED';
                    const glEntry = glMap.get(glKey) ?? {
                        glAccountCode: glKey,
                        totalPaymentAmountThb: 0,
                        approvedAmountThb: 0,
                        pendingApprovalAmountThb: 0,
                        isPendingApproval: false,
                    };
                    glEntry.totalPaymentAmountThb = roundThb(
                        glEntry.totalPaymentAmountThb + amt,
                    );
                    if (plan.isPendingApproval) {
                        glEntry.pendingApprovalAmountThb = roundThb(
                            glEntry.pendingApprovalAmountThb + amt,
                        );
                        glEntry.isPendingApproval = true;
                    } else {
                        glEntry.approvedAmountThb = roundThb(
                            glEntry.approvedAmountThb + amt,
                        );
                    }
                    glMap.set(glKey, glEntry);

                    const catEntry = catRollupMap.get(line.categoryId) ?? {
                        categoryId: line.categoryId,
                        categoryCode: cat?.CODE ?? `CAT-${line.categoryId}`,
                        categoryNameTh:
                            cat?.NAME_TH ?? `Category #${line.categoryId}`,
                        glAccountCode: cat?.GL_ACCOUNT_CODE ?? null,
                        totalPaymentAmountThb: 0,
                        approvedAmountThb: 0,
                        pendingApprovalAmountThb: 0,
                        isPendingApproval: false,
                    };
                    catEntry.totalPaymentAmountThb = roundThb(
                        catEntry.totalPaymentAmountThb + amt,
                    );
                    if (plan.isPendingApproval) {
                        catEntry.pendingApprovalAmountThb = roundThb(
                            catEntry.pendingApprovalAmountThb + amt,
                        );
                        catEntry.isPendingApproval = true;
                    } else {
                        catEntry.approvedAmountThb = roundThb(
                            catEntry.approvedAmountThb + amt,
                        );
                    }
                    catRollupMap.set(line.categoryId, catEntry);
                }
            }
        }

        const monthlyForecast = Array.from(monthMap.values()).sort(
            (a, b) =>
                a.paymentFiscalYear - b.paymentFiscalYear ||
                a.paymentFiscalMonth - b.paymentFiscalMonth,
        );

        const crossFyBreakdown = Array.from(crossFyMap.values())
            .sort((a, b) => a.paymentFiscalYear - b.paymentFiscalYear)
            .map((item) => ({
                ...item,
                statusLabel: item.isPendingApproval
                    ? PENDING_APPROVAL_LABEL
                    : APPROVED_STATUS_LABEL,
            }));

        const byOrganization = Array.from(orgMap.values())
            .sort(
                (a, b) =>
                    (a.divId ?? '').localeCompare(b.divId ?? '') ||
                    (a.deptId ?? '').localeCompare(b.deptId ?? '') ||
                    a.costCenterId.localeCompare(b.costCenterId),
            )
            .map((item) => ({
                ...item,
                statusLabel: item.isPendingApproval
                    ? PENDING_APPROVAL_LABEL
                    : APPROVED_STATUS_LABEL,
            }));

        const byGlAccount = Array.from(glMap.values())
            .sort((a, b) => a.glAccountCode.localeCompare(b.glAccountCode))
            .map((item) => ({
                ...item,
                statusLabel: item.isPendingApproval
                    ? PENDING_APPROVAL_LABEL
                    : APPROVED_STATUS_LABEL,
            }));

        const byCategory = Array.from(catRollupMap.values())
            .sort((a, b) => a.categoryCode.localeCompare(b.categoryCode))
            .map((item) => ({
                ...item,
                statusLabel: item.isPendingApproval
                    ? PENDING_APPROVAL_LABEL
                    : APPROVED_STATUS_LABEL,
            }));

        return {
            fiscalYearFilter: query?.fiscalYear ?? null,
            paymentFiscalYearFilter: query?.paymentFiscalYear ?? null,
            cycleTypeFilter: query?.cycleType ?? null,
            includeInReview,
            pendingApprovalCount,
            summary: {
                totalPaymentAmountThb,
                approvedAmountThb,
                pendingApprovalAmountThb,
                manualOverrideAmountThb,
                autoCalculatedAmountThb,
                fiscalYearsSpanned: crossFyBreakdown.map(
                    (f) => f.paymentFiscalYear,
                ),
                monthCount: monthlyForecast.length,
            },
            monthlyForecast,
            crossFyBreakdown,
            byOrganization,
            byGlAccount,
            byCategory,
        };
    }

    // ─── Shared Helpers ────────────────────────────────────────────────────────

    resolveReportVisibility(
        includeInReview: boolean | undefined,
        actor: BudgetActor,
    ): boolean {
        if (!includeInReview) {
            return false;
        }
        if (!actor.isAccounting && !actor.isManagement) {
            throw new ForbiddenException(
                'Only Accounting and Management roles can include in-review budgets (includeInReview=true)',
            );
        }
        return true;
    }

    private resolveScopedDeptFilter(
        requestedDeptId: string | undefined,
        actor: BudgetActor,
    ): { effectiveDeptId?: string; noAccessScope: boolean } {
        const trimmed = requestedDeptId?.trim() || undefined;
        if (actor.isAccounting || actor.isManagement) {
            return { effectiveDeptId: trimmed, noAccessScope: false };
        }

        if (trimmed && trimmed !== actor.deptId) {
            throw new ForbiddenException(
                `Department users can only view reports for their own department (${actor.deptId ?? 'unassigned'})`,
            );
        }
        if (!actor.deptId) {
            return { effectiveDeptId: undefined, noAccessScope: true };
        }
        return { effectiveDeptId: actor.deptId, noAccessScope: false };
    }

    private async fetchInReviewPlansIfAllowed(
        query: InReviewBudgetQuery,
        includeInReview: boolean,
        actor: BudgetActor,
    ): Promise<InReviewBudgetPlanData[]> {
        if (!includeInReview || (!actor.isAccounting && !actor.isManagement)) {
            return [];
        }
        if (!this.inReviewProvider) {
            return [];
        }

        const raw = await this.inReviewProvider.getInReviewPlans(query);
        if (!Array.isArray(raw)) {
            return [];
        }

        return raw.filter((item) => {
            if (item.status && item.status.trim().toUpperCase() !== 'IN_REVIEW') {
                return false;
            }
            if (
                query.fiscalYear !== undefined &&
                item.fiscalYear !== query.fiscalYear
            ) {
                return false;
            }
            if (query.cycleType && item.cycleType !== query.cycleType) {
                return false;
            }
            if (query.divId?.trim() && item.divId !== query.divId.trim()) {
                return false;
            }
            if (query.deptId?.trim() && item.deptId !== query.deptId.trim()) {
                return false;
            }
            if (
                query.costCenterId?.trim() &&
                item.costCenterId !== query.costCenterId.trim()
            ) {
                return false;
            }
            return true;
        });
    }

    private normalizeApprovedPlan(plan: BudgetPlan): NormalizedPlan {
        return {
            id: plan.ID,
            fiscalYear: plan.FISCAL_YEAR,
            cycleType: plan.cycle?.CYCLE_TYPE ?? plan.CYCLE_TYPE,
            divId: plan.DIV_ID ?? null,
            deptId: plan.DEPT_ID ?? null,
            costCenterId: plan.COST_CENTER_ID,
            versionNo: plan.VERSION_NO ?? 1,
            isSnapshot: Boolean(plan.IS_SNAPSHOT),
            isPendingApproval: false,
            statusLabel: APPROVED_STATUS_LABEL,
            lines: (plan.lines ?? []).map((line) => ({
                categoryId: line.CATEGORY_ID,
                targetYear: line.TARGET_YEAR,
                fiscalMonth: line.FISCAL_MONTH,
                amountThb: roundThb(Number(line.AMOUNT_THB ?? 0)),
                paymentOffsetMonths: Number(line.PAYMENT_OFFSET_MONTHS ?? 0),
                paymentPlans: (line.paymentPlans ?? []).map((pp) => ({
                    paymentFiscalYear: pp.PAYMENT_FISCAL_YEAR,
                    paymentFiscalMonth: pp.PAYMENT_FISCAL_MONTH,
                    paymentAmountThb: roundThb(
                        Number(pp.PAYMENT_AMOUNT_THB ?? 0),
                    ),
                    isManualOverride: Boolean(pp.IS_MANUAL_OVERRIDE),
                })),
            })),
        };
    }

    private normalizeInReviewPlan(
        plan: InReviewBudgetPlanData,
    ): NormalizedPlan {
        return {
            id: null,
            fiscalYear: plan.fiscalYear,
            cycleType: plan.cycleType,
            divId: plan.divId ?? null,
            deptId: plan.deptId ?? null,
            costCenterId: plan.costCenterId,
            versionNo: plan.versionNo ?? 9999,
            isSnapshot: false,
            isPendingApproval: true,
            statusLabel: PENDING_APPROVAL_LABEL,
            lines: (plan.lines ?? []).map((line) => ({
                categoryId: line.categoryId,
                targetYear: line.targetYear,
                fiscalMonth: line.fiscalMonth,
                amountThb: roundThb(Number(line.amountThb ?? 0)),
                paymentOffsetMonths: Number(line.paymentOffsetMonths ?? 0),
                paymentPlans: (line.paymentPlans ?? []).map((pp) => ({
                    paymentFiscalYear: pp.paymentFiscalYear,
                    paymentFiscalMonth: pp.paymentFiscalMonth,
                    paymentAmountThb: roundThb(
                        Number(pp.paymentAmountThb ?? 0),
                    ),
                    isManualOverride: Boolean(pp.isManualOverride),
                })),
            })),
        };
    }

    private selectEffectiveNormalizedPlans(
        approvedPlans: NormalizedPlan[],
        inReviewPlans: NormalizedPlan[],
        preferredCycleType?: BudgetCycleType,
    ): NormalizedPlan[] {
        const grouped = new Map<string, NormalizedPlan[]>();
        for (const plan of [...approvedPlans, ...inReviewPlans]) {
            if (preferredCycleType && plan.cycleType !== preferredCycleType) {
                continue;
            }
            const key = `${plan.fiscalYear}::${plan.costCenterId}`;
            const list = grouped.get(key) ?? [];
            list.push(plan);
            grouped.set(key, list);
        }

        const winners: NormalizedPlan[] = [];
        for (const candidates of grouped.values()) {
            const winner = this.pickWinnerPlan(candidates);
            if (winner) {
                winners.push(winner);
            }
        }
        return winners;
    }

    private pickWinnerPlan(
        candidates: NormalizedPlan[],
    ): NormalizedPlan | null {
        if (!candidates.length) {
            return null;
        }
        return [...candidates].sort((a, b) => {
            const typeDiff =
                (CYCLE_TYPE_PRIORITY[b.cycleType] ?? 0) -
                (CYCLE_TYPE_PRIORITY[a.cycleType] ?? 0);
            if (typeDiff !== 0) return typeDiff;

            // Within the same cycle type, an IN_REVIEW submission previews over prior approved snapshot
            const pendingDiff =
                (b.isPendingApproval ? 1 : 0) - (a.isPendingApproval ? 1 : 0);
            if (pendingDiff !== 0) return pendingDiff;

            const snapDiff = (b.isSnapshot ? 1 : 0) - (a.isSnapshot ? 1 : 0);
            if (snapDiff !== 0) return snapDiff;

            const verDiff = (b.versionNo ?? 0) - (a.versionNo ?? 0);
            if (verDiff !== 0) return verDiff;

            return (b.id ?? 0) - (a.id ?? 0);
        })[0];
    }

    private sumYearLines(
        lines: NormalizedLine[],
        upToMonth: number | null,
    ): number {
        const monthly = lines.filter(
            (l) =>
                l.fiscalMonth !== null &&
                l.fiscalMonth >= 1 &&
                l.fiscalMonth <= 12,
        );
        if (monthly.length > 0) {
            return roundThb(
                monthly
                    .filter((l) =>
                        upToMonth !== null
                            ? (l.fiscalMonth as number) <= upToMonth
                            : true,
                    )
                    .reduce((sum, l) => sum + l.amountThb, 0),
            );
        }
        if (upToMonth !== null) {
            return 0;
        }
        return roundThb(lines.reduce((sum, l) => sum + l.amountThb, 0));
    }

    private matchesCategoryFilters(
        cat: BudgetCategory | undefined,
        categoryId: number,
        filters: {
            mainTypeCode?: string;
            categoryId?: number;
            glAccountCode?: string;
        },
    ): boolean {
        if (
            filters.categoryId !== undefined &&
            categoryId !== filters.categoryId
        ) {
            return false;
        }
        if (
            filters.mainTypeCode?.trim() &&
            cat?.MAIN_TYPE_CODE !== filters.mainTypeCode.trim()
        ) {
            return false;
        }
        if (
            filters.glAccountCode?.trim() &&
            cat?.GL_ACCOUNT_CODE !== filters.glAccountCode.trim()
        ) {
            return false;
        }
        return true;
    }

    computeVariance(baseAmount: number, compareAmount: number): VarianceMetric {
        const base = roundThb(baseAmount);
        const compare = roundThb(compareAmount);
        const diffThb = roundThb(compare - base);
        const diffPct =
            base !== 0 ? roundThb((diffThb / Math.abs(base)) * 100) : null;
        return { diffThb, diffPct };
    }

    private computeUtilizationPct(used: number, budget: number): number {
        if (budget <= 0) {
            return 0;
        }
        return roundThb((used / budget) * 100);
    }

    private resolveFiscalYear(
        requested: number | undefined,
        cycles: BudgetCycle[],
    ): number {
        if (requested !== undefined) {
            return requested;
        }
        const openCycle = cycles.find((c) => c.STATUS === BudgetCycleStatus.OPEN);
        if (openCycle) {
            return openCycle.FISCAL_YEAR;
        }
        if (cycles.length > 0) {
            return cycles[0].FISCAL_YEAR;
        }
        const now = new Date();
        const calMonth = now.getUTCMonth() + 1;
        const calYear = now.getUTCFullYear();
        return calMonth >= 4 ? calYear : calYear - 1;
    }

    private resolveAsOfMonth(
        requested: number | undefined,
        fiscalYear: number,
    ): number {
        if (requested !== undefined) {
            if (requested < 1 || requested > 12) {
                throw new BadRequestException(
                    'asOfMonth must be between 1 and 12 (1=Apr..12=Mar)',
                );
            }
            return requested;
        }
        const now = new Date();
        const calMonth = now.getUTCMonth() + 1;
        const calYear = now.getUTCFullYear();
        const currentFy = calMonth >= 4 ? calYear : calYear - 1;
        if (fiscalYear === currentFy) {
            return calMonth >= 4 ? calMonth - 3 : calMonth + 9;
        }
        return 12;
    }

    private fiscalMonthToCalendar(
        fiscalYear: number,
        fiscalMonth: number,
    ): { calendarYear: number; calendarMonth: number } {
        if (fiscalMonth <= 9) {
            return {
                calendarYear: fiscalYear,
                calendarMonth: fiscalMonth + 3,
            };
        }
        return {
            calendarYear: fiscalYear + 1,
            calendarMonth: fiscalMonth - 9,
        };
    }

    private toIsoDateString(val: string | Date): string {
        if (typeof val === 'string') {
            return val.slice(0, 10);
        }
        if (val instanceof Date && !Number.isNaN(val.getTime())) {
            return val.toISOString().slice(0, 10);
        }
        return String(val ?? '').slice(0, 10);
    }

    private emptyMonthlySeries(): ActualVsBudgetMonthCell[] {
        return FISCAL_MONTH_LABELS.map((meta) => ({
            fiscalMonth: meta.fiscalMonth,
            calendarMonth: meta.calendarMonth,
            label: meta.label,
            budgetThb: 0,
            approvedBudgetThb: 0,
            pendingApprovalBudgetThb: 0,
            committedThb: 0,
            actualThb: 0,
            usedThb: 0,
            availableThb: 0,
        }));
    }

    private aggregateMonthlySeries(
        rows: ActualVsBudgetRow[],
    ): ActualVsBudgetMonthCell[] {
        return FISCAL_MONTH_LABELS.map((meta, idx) => {
            let approvedBudgetThb = 0;
            let pendingApprovalBudgetThb = 0;
            let committedThb = 0;
            let actualThb = 0;

            for (const row of rows) {
                const cell = row.months[idx];
                if (!cell) continue;
                approvedBudgetThb = roundThb(
                    approvedBudgetThb + cell.approvedBudgetThb,
                );
                pendingApprovalBudgetThb = roundThb(
                    pendingApprovalBudgetThb + cell.pendingApprovalBudgetThb,
                );
                committedThb = roundThb(committedThb + cell.committedThb);
                actualThb = roundThb(actualThb + cell.actualThb);
            }

            const budgetThb = roundThb(
                approvedBudgetThb + pendingApprovalBudgetThb,
            );
            const usedThb = roundThb(committedThb + actualThb);

            return {
                fiscalMonth: meta.fiscalMonth,
                calendarMonth: meta.calendarMonth,
                label: meta.label,
                budgetThb,
                approvedBudgetThb,
                pendingApprovalBudgetThb,
                committedThb,
                actualThb,
                usedThb,
                availableThb: roundThb(budgetThb - usedThb),
            };
        });
    }

    private sumActualVsBudgetRows(rows: ActualVsBudgetRow[]) {
        let approvedBudgetThb = 0;
        let pendingApprovalBudgetThb = 0;
        let committedThb = 0;
        let actualThb = 0;

        for (const row of rows) {
            approvedBudgetThb = roundThb(
                approvedBudgetThb + row.approvedBudgetThb,
            );
            pendingApprovalBudgetThb = roundThb(
                pendingApprovalBudgetThb + row.pendingApprovalBudgetThb,
            );
            committedThb = roundThb(committedThb + row.committedThb);
            actualThb = roundThb(actualThb + row.actualThb);
        }

        const budgetThb = roundThb(
            approvedBudgetThb + pendingApprovalBudgetThb,
        );
        const usedThb = roundThb(committedThb + actualThb);
        const availableThb = roundThb(budgetThb - usedThb);

        return {
            budgetThb,
            approvedBudgetThb,
            pendingApprovalBudgetThb,
            committedThb,
            actualThb,
            usedThb,
            availableThb,
            utilizationPct: this.computeUtilizationPct(usedThb, budgetThb),
        };
    }

    private rollupActualVsBudgetRows(
        rows: ActualVsBudgetRow[],
        keySelector: (row: ActualVsBudgetRow) => string,
        labelSelector: (row: ActualVsBudgetRow) => string,
    ): ActualVsBudgetGroupRollup[] {
        const map = new Map<
            string,
            {
                key: string;
                label: string;
                approvedBudgetThb: number;
                pendingApprovalBudgetThb: number;
                committedThb: number;
                actualThb: number;
            }
        >();

        for (const row of rows) {
            const key = keySelector(row);
            const entry = map.get(key) ?? {
                key,
                label: labelSelector(row),
                approvedBudgetThb: 0,
                pendingApprovalBudgetThb: 0,
                committedThb: 0,
                actualThb: 0,
            };
            entry.approvedBudgetThb = roundThb(
                entry.approvedBudgetThb + row.approvedBudgetThb,
            );
            entry.pendingApprovalBudgetThb = roundThb(
                entry.pendingApprovalBudgetThb + row.pendingApprovalBudgetThb,
            );
            entry.committedThb = roundThb(entry.committedThb + row.committedThb);
            entry.actualThb = roundThb(entry.actualThb + row.actualThb);
            map.set(key, entry);
        }

        return Array.from(map.values())
            .sort((a, b) => a.key.localeCompare(b.key))
            .map((entry) => {
                const budgetThb = roundThb(
                    entry.approvedBudgetThb + entry.pendingApprovalBudgetThb,
                );
                const usedThb = roundThb(entry.committedThb + entry.actualThb);
                const availableThb = roundThb(budgetThb - usedThb);
                return {
                    key: entry.key,
                    label: entry.label,
                    budgetThb,
                    approvedBudgetThb: entry.approvedBudgetThb,
                    pendingApprovalBudgetThb: entry.pendingApprovalBudgetThb,
                    committedThb: entry.committedThb,
                    actualThb: entry.actualThb,
                    usedThb,
                    availableThb,
                    utilizationPct: this.computeUtilizationPct(
                        usedThb,
                        budgetThb,
                    ),
                };
            });
    }

    private rollupFiveYear(
        rows: FiveYearReportRow[],
        keySelector: (row: FiveYearReportRow) => string,
    ): Array<{
        key: string;
        values: FiveYearTrendValues;
        isPendingApproval: boolean;
    }> {
        const map = new Map<
            string,
            {
                key: string;
                Y0: number;
                Y1: number;
                Y2: number;
                Y3: number;
                Y4: number;
                isPendingApproval: boolean;
            }
        >();

        for (const r of rows) {
            const key = keySelector(r);
            const entry = map.get(key) ?? {
                key,
                Y0: 0,
                Y1: 0,
                Y2: 0,
                Y3: 0,
                Y4: 0,
                isPendingApproval: false,
            };
            entry.Y0 = roundThb(entry.Y0 + r.Y0);
            entry.Y1 = roundThb(entry.Y1 + r.Y1);
            entry.Y2 = roundThb(entry.Y2 + r.Y2);
            entry.Y3 = roundThb(entry.Y3 + r.Y3);
            entry.Y4 = roundThb(entry.Y4 + r.Y4);
            if (r.isPendingApproval) {
                entry.isPendingApproval = true;
            }
            map.set(key, entry);
        }

        return Array.from(map.values())
            .sort((a, b) => a.key.localeCompare(b.key))
            .map((e) => ({
                key: e.key,
                isPendingApproval: e.isPendingApproval,
                values: {
                    Y0: e.Y0,
                    Y1: e.Y1,
                    Y2: e.Y2,
                    Y3: e.Y3,
                    Y4: e.Y4,
                    fiveYearTotalThb: roundThb(e.Y0 + e.Y1 + e.Y2 + e.Y3 + e.Y4),
                },
            }));
    }

    private rollupPoolOrg(
        consumers: SharedPoolUsageConsumerItem[],
        keySelector: (c: SharedPoolUsageConsumerItem) => string,
        grandUsed: number,
    ): SharedPoolUsageOrgRollup[] {
        const map = new Map<string, SharedPoolUsageOrgRollup>();
        for (const c of consumers) {
            const id = keySelector(c);
            const entry = map.get(id) ?? {
                id,
                committedThb: 0,
                actualThb: 0,
                totalUsedThb: 0,
                shareOfUsagePct: 0,
                txCount: 0,
            };
            entry.committedThb = roundThb(entry.committedThb + c.committedThb);
            entry.actualThb = roundThb(entry.actualThb + c.actualThb);
            entry.totalUsedThb = roundThb(entry.totalUsedThb + c.totalUsedThb);
            entry.txCount += c.txCount;
            map.set(id, entry);
        }

        return Array.from(map.values())
            .map((entry) => ({
                ...entry,
                shareOfUsagePct:
                    grandUsed > 0
                        ? roundThb((entry.totalUsedThb / grandUsed) * 100)
                        : 0,
            }))
            .sort((a, b) => b.totalUsedThb - a.totalUsedThb);
    }
}
