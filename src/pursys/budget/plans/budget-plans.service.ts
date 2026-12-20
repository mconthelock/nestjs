import {
    BadRequestException,
    ForbiddenException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import {
    BudgetCategory,
    BudgetCategoryScope,
} from 'src/common/Entities/pursys/table/BUDGET_CATEGORIES.entity';
import {
    BudgetCycleStatus,
    BudgetCycleType,
} from 'src/common/Entities/pursys/table/BUDGET_CYCLES.entity';
import { BudgetLine } from 'src/common/Entities/pursys/table/BUDGET_LINES.entity';
import { BudgetMainType } from 'src/common/Entities/pursys/table/BUDGET_MAIN_TYPES.entity';
import { BudgetPaymentPlan } from 'src/common/Entities/pursys/table/BUDGET_PAYMENT_PLANS.entity';
import { BudgetPlan } from 'src/common/Entities/pursys/table/BUDGET_PLANS.entity';
import { BudgetActor } from '../common/budget-rbac';
import { FISCAL_MONTH_LABELS } from '../cycles/budget-cycles.service';
import {
    BudgetPaymentCalculatorService,
    MonthlyCashOutflowSummaryItem,
    PaymentPreviewResult,
    roundThb,
} from './budget-payment-calculator.service';
import {
    BudgetPlanExcelService,
    ExcelImportValidationResult,
    PlanHorizon,
} from './budget-plan-excel.service';
import { BudgetPlanRepository } from './budget-plan.repository';
import { ListBudgetPlansQueryDto } from './dto/list-plans-query.dto';
import { PaymentPreviewDto } from './dto/payment-preview.dto';

export interface WorkspacePaymentPlanItem {
    id: number | null;
    paymentFiscalYear: number;
    paymentFiscalMonth: number;
    paymentAmountThb: number;
    isManualOverride: boolean;
}

export interface WorkspaceMonthCell {
    fiscalMonth: number;
    calendarMonth: number;
    label: string;
    isLocked: boolean;
    lineId: number | null;
    amountThb: number;
    paymentOffsetMonths: number;
    paymentPlans: WorkspacePaymentPlanItem[];
}

export interface WorkspaceMonthlyYear {
    fiscalYear: number;
    isEditable: boolean;
    totalThb: number;
    referenceTotalThb?: number | null;
    months: WorkspaceMonthCell[];
}

export interface WorkspaceAnnualYear {
    fiscalYear: number;
    isEditable: boolean;
    lineId: number | null;
    amountThb: number;
    referenceTotalThb: number | null;
}

export interface WorkspaceCategoryNode {
    id: number;
    mainTypeCode: string;
    parentId: number | null;
    code: string;
    nameTh: string;
    nameEn: string | null;
    scope: BudgetCategoryScope;
    ownerDeptId: string | null;
    isLeaf: boolean;
    glAccountCode: string | null;
    isActive: boolean;
    Y0: WorkspaceMonthlyYear;
    Y1: WorkspaceMonthlyYear;
    Y2: WorkspaceAnnualYear;
    Y3: WorkspaceAnnualYear;
    Y4: WorkspaceAnnualYear;
    fiveYearTotalThb: number;
    children: WorkspaceCategoryNode[];
}

export interface WorkspaceMainTypeRollup {
    code: string;
    nameTh: string;
    nameEn: string | null;
    Y0: WorkspaceMonthlyYear;
    Y1: WorkspaceMonthlyYear;
    Y2: WorkspaceAnnualYear;
    Y3: WorkspaceAnnualYear;
    Y4: WorkspaceAnnualYear;
    fiveYearTotalThb: number;
    categories: WorkspaceCategoryNode[];
}

export interface BudgetPlanWorkspaceResponse {
    plan: {
        id: number;
        cycleId: number;
        fiscalYear: number;
        cycleType: BudgetCycleType;
        cycleStatus: BudgetCycleStatus | null;
        divId: string | null;
        deptId: string | null;
        costCenterId: string;
        versionNo: number;
        isSnapshot: boolean;
        approvedBy: string | null;
        approvedAt: Date | null;
    };
    horizon: PlanHorizon;
    editableYears: Array<'Y0' | 'Y1' | 'Y2' | 'Y3' | 'Y4'>;
    lockedUntilMonth: number;
    lockedMonths: number[];
    monthsMeta: Array<{
        fiscalMonth: number;
        calendarMonth: number;
        label: string;
        isLockedForY0: boolean;
        isLockedForY1: boolean;
    }>;
    mainTypes: WorkspaceMainTypeRollup[];
    grandTotal: {
        Y0: WorkspaceMonthlyYear;
        Y1: WorkspaceMonthlyYear;
        Y2: WorkspaceAnnualYear;
        Y3: WorkspaceAnnualYear;
        Y4: WorkspaceAnnualYear;
        fiveYearTotalThb: number;
    };
    paymentScheduleSummary: MonthlyCashOutflowSummaryItem[];
}

export interface ExcelImportResult {
    planId: number;
    cycleType: BudgetCycleType;
    fiscalYear: number;
    importedCategories: number;
    linesSaved: number;
    autoPaymentPlansUpdated: number;
    manualOverridesPreserved: number;
}

@Injectable()
export class BudgetPlansService {
    constructor(
        private readonly planRepo: BudgetPlanRepository,
        private readonly paymentCalculator: BudgetPaymentCalculatorService,
        private readonly excelService: BudgetPlanExcelService,
    ) {}

    async listPlans(
        query: ListBudgetPlansQueryDto | undefined,
        actor: BudgetActor,
    ): Promise<BudgetPlan[]> {
        if (!actor.isAccounting && !actor.isManagement) {
            if (
                query?.deptId?.trim() &&
                actor.deptId &&
                query.deptId.trim() !== actor.deptId
            ) {
                throw new ForbiddenException(
                    `Department users can only view plans for their own department (${actor.deptId})`,
                );
            }
            if (!actor.deptId) {
                return [];
            }
            return this.planRepo.findPlans({
                ...query,
                deptId: actor.deptId,
            });
        }

        return this.planRepo.findPlans(query);
    }

    async getPlanWorkspace(
        id: number,
        actor: BudgetActor,
    ): Promise<BudgetPlanWorkspaceResponse> {
        const plan = await this.planRepo.findPlanByIdWithDetails(id);
        if (!plan) {
            throw new NotFoundException(`Budget plan #${id} not found`);
        }
        this.assertCanViewPlan(plan, actor);

        const cycleType = plan.cycle?.CYCLE_TYPE ?? plan.CYCLE_TYPE;
        const horizon = this.resolveHorizon(plan.FISCAL_YEAR, cycleType);
        const lockedUntilMonth = this.resolveLockedUntilMonth(plan, cycleType);
        const editableYears: Array<'Y0' | 'Y1' | 'Y2' | 'Y3' | 'Y4'> =
            cycleType === BudgetCycleType.OB
                ? ['Y0', 'Y1', 'Y2', 'Y3', 'Y4']
                : ['Y0'];

        const [allMainTypes, allCategories] = await Promise.all([
            this.planRepo.findAllMainTypes(),
            this.planRepo.findAllCategories(),
        ]);

        const lines = plan.lines ?? [];
        const workspaceCategories = this.selectWorkspaceCategories(
            plan,
            allCategories,
            lines,
        );

        const linesByCat = new Map<number, BudgetLine[]>();
        for (const line of lines) {
            const list = linesByCat.get(line.CATEGORY_ID) ?? [];
            list.push(line);
            linesByCat.set(line.CATEGORY_ID, list);
        }

        const mainTypeMap = new Map<string, BudgetMainType>(
            allMainTypes.map((mt) => [mt.CODE, mt]),
        );

        const nodeMap = new Map<number, WorkspaceCategoryNode>();
        for (const cat of workspaceCategories) {
            nodeMap.set(
                cat.ID,
                this.buildInitialNode(
                    cat,
                    linesByCat.get(cat.ID) ?? [],
                    horizon,
                    cycleType,
                    lockedUntilMonth,
                ),
            );
        }

        const rootsByMainType = new Map<string, WorkspaceCategoryNode[]>();
        for (const cat of workspaceCategories) {
            const node = nodeMap.get(cat.ID)!;
            if (cat.PARENT_ID !== null && nodeMap.has(cat.PARENT_ID)) {
                nodeMap.get(cat.PARENT_ID)!.children.push(node);
            } else {
                const list = rootsByMainType.get(cat.MAIN_TYPE_CODE) ?? [];
                list.push(node);
                rootsByMainType.set(cat.MAIN_TYPE_CODE, list);
            }
        }

        // Bottom-up auto-rollup across unlimited tree depth
        for (const [, roots] of rootsByMainType) {
            for (const root of roots) {
                this.rollupCategoryNode(root, horizon, cycleType, lockedUntilMonth);
            }
        }

        const mainTypeCodes = Array.from(
            new Set([
                ...allMainTypes
                    .filter((mt) => mt.IS_ACTIVE || rootsByMainType.has(mt.CODE))
                    .map((mt) => mt.CODE),
                ...rootsByMainType.keys(),
            ]),
        ).sort();

        const mainTypes: WorkspaceMainTypeRollup[] = mainTypeCodes.map(
            (code) => {
                const mt = mainTypeMap.get(code);
                const categories = rootsByMainType.get(code) ?? [];
                const aggregated = this.aggregateNodes(
                    categories,
                    horizon,
                    cycleType,
                    lockedUntilMonth,
                );
                return {
                    code,
                    nameTh: mt?.NAME_TH ?? code,
                    nameEn: mt?.NAME_EN ?? null,
                    ...aggregated,
                    categories,
                };
            },
        );

        const grandAggregated = this.aggregateNodes(
            mainTypes,
            horizon,
            cycleType,
            lockedUntilMonth,
        );

        const allPaymentSlots = lines.flatMap((line) =>
            (line.paymentPlans ?? []).map((p) => ({
                paymentFiscalYear: p.PAYMENT_FISCAL_YEAR,
                paymentFiscalMonth: p.PAYMENT_FISCAL_MONTH,
                paymentAmountThb: Number(p.PAYMENT_AMOUNT_THB ?? 0),
            })),
        );
        const paymentScheduleSummary =
            this.paymentCalculator.summarizeCashOutflow(allPaymentSlots);

        const lockedMonths = Array.from(
            { length: lockedUntilMonth },
            (_, idx) => idx + 1,
        );

        return {
            plan: {
                id: plan.ID,
                cycleId: plan.CYCLE_ID,
                fiscalYear: plan.FISCAL_YEAR,
                cycleType,
                cycleStatus: plan.cycle?.STATUS ?? null,
                divId: plan.DIV_ID,
                deptId: plan.DEPT_ID,
                costCenterId: plan.COST_CENTER_ID,
                versionNo: plan.VERSION_NO,
                isSnapshot: Boolean(plan.IS_SNAPSHOT),
                approvedBy: plan.APPROVED_BY,
                approvedAt: plan.APPROVED_AT,
            },
            horizon,
            editableYears,
            lockedUntilMonth,
            lockedMonths,
            monthsMeta: FISCAL_MONTH_LABELS.map((m) => ({
                fiscalMonth: m.fiscalMonth,
                calendarMonth: m.calendarMonth,
                label: m.label,
                isLockedForY0: m.fiscalMonth <= lockedUntilMonth,
                isLockedForY1: false,
            })),
            mainTypes,
            grandTotal: grandAggregated,
            paymentScheduleSummary,
        };
    }

    previewPayments(dto: PaymentPreviewDto): PaymentPreviewResult {
        return this.paymentCalculator.previewPayments(dto.items);
    }

    async generateExcelTemplate(
        id: number,
        actor: BudgetActor,
    ): Promise<{ buffer: Buffer; filename: string }> {
        const plan = await this.planRepo.findPlanByIdWithDetails(id);
        if (!plan) {
            throw new NotFoundException(`Budget plan #${id} not found`);
        }
        this.assertCanViewPlan(plan, actor);

        const cycleType = plan.cycle?.CYCLE_TYPE ?? plan.CYCLE_TYPE;
        const horizon = this.resolveHorizon(plan.FISCAL_YEAR, cycleType);
        const lockedUntilMonth = this.resolveLockedUntilMonth(plan, cycleType);

        const allCategories = await this.planRepo.findAllCategories();
        const lines = plan.lines ?? [];
        const lineCategoryIds = new Set(lines.map((l) => l.CATEGORY_ID));

        const leafCategories = allCategories.filter((cat) => {
            if (!cat.IS_LEAF) {
                return false;
            }
            if (lineCategoryIds.has(cat.ID)) {
                return true;
            }
            if (!cat.IS_ACTIVE) {
                return false;
            }
            if (
                cat.SCOPE === BudgetCategoryScope.DEPT &&
                plan.DEPT_ID &&
                cat.OWNER_DEPT_ID !== plan.DEPT_ID
            ) {
                return false;
            }
            return true;
        });

        const buffer = await this.excelService.buildTemplateBuffer({
            plan,
            cycleType,
            horizon,
            lockedUntilMonth,
            leafCategories,
            existingLines: lines,
        });

        return {
            buffer,
            filename: `budget-plan-${plan.ID}-FY${plan.FISCAL_YEAR}-${cycleType}.xlsx`,
        };
    }

    async validateExcelImport(
        id: number,
        file: Express.Multer.File | undefined,
        actor: BudgetActor,
    ): Promise<ExcelImportValidationResult> {
        if (!file?.buffer) {
            throw new BadRequestException('Excel file (.xlsx) is required');
        }

        const plan = await this.planRepo.findPlanByIdWithDetails(id);
        if (!plan) {
            throw new NotFoundException(`Budget plan #${id} not found`);
        }
        this.assertCanEditPlan(plan, actor);

        const cycleType = plan.cycle?.CYCLE_TYPE ?? plan.CYCLE_TYPE;
        const horizon = this.resolveHorizon(plan.FISCAL_YEAR, cycleType);
        const lockedUntilMonth = this.resolveLockedUntilMonth(plan, cycleType);
        const allCategories = await this.planRepo.findAllCategories();

        return this.excelService.parseAndValidateWorkbook({
            buffer: file.buffer,
            plan,
            cycleType,
            horizon,
            lockedUntilMonth,
            allCategories,
            existingLines: plan.lines ?? [],
        });
    }

    async importExcel(
        id: number,
        file: Express.Multer.File | undefined,
        actor: BudgetActor,
    ): Promise<ExcelImportResult> {
        if (!file?.buffer) {
            throw new BadRequestException('Excel file (.xlsx) is required');
        }

        const plan = await this.planRepo.findPlanByIdWithDetails(id);
        if (!plan) {
            throw new NotFoundException(`Budget plan #${id} not found`);
        }
        this.assertCanEditPlan(plan, actor);

        if (plan.cycle?.STATUS === BudgetCycleStatus.CLOSED) {
            throw new BadRequestException(
                `Budget cycle #${plan.CYCLE_ID} is CLOSED and cannot be imported`,
            );
        }

        const cycleType = plan.cycle?.CYCLE_TYPE ?? plan.CYCLE_TYPE;
        const horizon = this.resolveHorizon(plan.FISCAL_YEAR, cycleType);
        const lockedUntilMonth = this.resolveLockedUntilMonth(plan, cycleType);
        const allCategories = await this.planRepo.findAllCategories();
        const existingLines = plan.lines ?? [];

        const validation = await this.excelService.parseAndValidateWorkbook({
            buffer: file.buffer,
            plan,
            cycleType,
            horizon,
            lockedUntilMonth,
            allCategories,
            existingLines,
        });

        if (!validation.valid) {
            throw new BadRequestException({
                message: 'Excel import validation failed',
                errors: validation.errors,
            });
        }

        const existingMap = new Map<string, BudgetLine>();
        for (const line of existingLines) {
            existingMap.set(
                this.lineKey(
                    line.CATEGORY_ID,
                    line.TARGET_YEAR,
                    line.FISCAL_MONTH,
                ),
                line,
            );
        }

        const linesToSave: Partial<BudgetLine>[] = [];
        const monthlyLineTargets: Array<{
            key: string;
            existingPaymentPlans: BudgetPaymentPlan[];
        }> = [];

        const stageMonthlyLine = (
            categoryId: number,
            targetYear: number,
            fiscalMonth: number,
            amountThb: number,
            offsetMonths: number,
        ) => {
            const key = this.lineKey(categoryId, targetYear, fiscalMonth);
            const existing = existingMap.get(key);
            if (!existing && amountThb === 0 && offsetMonths === 0) {
                return;
            }
            linesToSave.push({
                ...(existing ? { ID: existing.ID } : {}),
                PLAN_ID: plan.ID,
                CATEGORY_ID: categoryId,
                TARGET_YEAR: targetYear,
                FISCAL_MONTH: fiscalMonth,
                AMOUNT_THB: amountThb,
                PAYMENT_OFFSET_MONTHS: offsetMonths,
                REFERENCE_TOTAL_THB: existing?.REFERENCE_TOTAL_THB ?? null,
            });
            monthlyLineTargets.push({
                key,
                existingPaymentPlans: existing?.paymentPlans ?? [],
            });
        };

        const stageAnnualLine = (
            categoryId: number,
            targetYear: number,
            amountThb: number,
        ) => {
            const key = this.lineKey(categoryId, targetYear, null);
            const existing = existingMap.get(key);
            if (!existing && amountThb === 0) {
                return;
            }
            linesToSave.push({
                ...(existing ? { ID: existing.ID } : {}),
                PLAN_ID: plan.ID,
                CATEGORY_ID: categoryId,
                TARGET_YEAR: targetYear,
                FISCAL_MONTH: null,
                AMOUNT_THB: amountThb,
                PAYMENT_OFFSET_MONTHS: existing?.PAYMENT_OFFSET_MONTHS ?? 0,
                REFERENCE_TOTAL_THB: existing?.REFERENCE_TOTAL_THB ?? null,
            });
        };

        const isReviewCycle =
            cycleType === BudgetCycleType.MYR ||
            cycleType === BudgetCycleType.FYR;

        for (const row of validation.parsedRows) {
            for (let m = 1; m <= 12; m++) {
                if (isReviewCycle && m <= lockedUntilMonth) {
                    // Locked MYR/FYR months are never modified
                    continue;
                }
                stageMonthlyLine(
                    row.categoryId,
                    horizon.Y0,
                    m,
                    row.y0Months[m] ?? 0,
                    row.y0OffsetMonths,
                );
            }

            if (cycleType === BudgetCycleType.OB) {
                for (let m = 1; m <= 12; m++) {
                    stageMonthlyLine(
                        row.categoryId,
                        horizon.Y1,
                        m,
                        row.y1Months[m] ?? 0,
                        row.y1OffsetMonths,
                    );
                }
                stageAnnualLine(row.categoryId, horizon.Y2, row.y2AnnualThb);
                stageAnnualLine(row.categoryId, horizon.Y3, row.y3AnnualThb);
                stageAnnualLine(row.categoryId, horizon.Y4, row.y4AnnualThb);
            }
        }

        const savedLines = await this.planRepo.saveBudgetLines(linesToSave);
        const savedMap = new Map<string, BudgetLine>();
        for (const saved of savedLines) {
            savedMap.set(
                this.lineKey(
                    saved.CATEGORY_ID,
                    saved.TARGET_YEAR,
                    saved.FISCAL_MONTH,
                ),
                saved,
            );
        }

        const lineIdsToDeleteAuto: number[] = [];
        const autoPaymentPlansToInsert: Partial<BudgetPaymentPlan>[] = [];
        let manualOverridesPreserved = 0;

        for (const target of monthlyLineTargets) {
            const savedLine = savedMap.get(target.key);
            if (!savedLine) {
                continue;
            }

            const existingSlots = target.existingPaymentPlans.map((p) => ({
                paymentFiscalYear: p.PAYMENT_FISCAL_YEAR,
                paymentFiscalMonth: p.PAYMENT_FISCAL_MONTH,
                paymentAmountThb: Number(p.PAYMENT_AMOUNT_THB),
                isManualOverride: Boolean(p.IS_MANUAL_OVERRIDE),
            }));

            const calc = this.paymentCalculator.calculateLinePaymentPlans({
                categoryId: savedLine.CATEGORY_ID,
                targetYear: savedLine.TARGET_YEAR,
                fiscalMonth: savedLine.FISCAL_MONTH!,
                amountThb: Number(savedLine.AMOUNT_THB),
                paymentOffsetMonths: savedLine.PAYMENT_OFFSET_MONTHS,
                existingPaymentPlans: existingSlots,
            });

            if (calc.isManualOverridePreserved) {
                manualOverridesPreserved += calc.paymentPlans.length;
                if (existingSlots.some((s) => !s.isManualOverride)) {
                    lineIdsToDeleteAuto.push(savedLine.ID);
                }
                continue;
            }

            lineIdsToDeleteAuto.push(savedLine.ID);
            if (Number(savedLine.AMOUNT_THB) > 0) {
                for (const slot of calc.paymentPlans) {
                    autoPaymentPlansToInsert.push({
                        BUDGET_LINE_ID: savedLine.ID,
                        PAYMENT_FISCAL_YEAR: slot.paymentFiscalYear,
                        PAYMENT_FISCAL_MONTH: slot.paymentFiscalMonth,
                        PAYMENT_AMOUNT_THB: slot.paymentAmountThb,
                        IS_MANUAL_OVERRIDE: false,
                    });
                }
            }
        }

        if (lineIdsToDeleteAuto.length > 0) {
            await this.planRepo.deleteAutoPaymentPlansByLineIds(
                lineIdsToDeleteAuto,
            );
        }
        if (autoPaymentPlansToInsert.length > 0) {
            await this.planRepo.savePaymentPlans(autoPaymentPlansToInsert);
        }

        return {
            planId: plan.ID,
            cycleType,
            fiscalYear: plan.FISCAL_YEAR,
            importedCategories: validation.parsedRows.length,
            linesSaved: savedLines.length,
            autoPaymentPlansUpdated: autoPaymentPlansToInsert.length,
            manualOverridesPreserved,
        };
    }

    // ─── Helpers ───────────────────────────────────────────────────────────────

    resolveHorizon(
        fiscalYear: number,
        cycleType: BudgetCycleType,
    ): PlanHorizon {
        const y0 =
            cycleType === BudgetCycleType.OB ? fiscalYear - 1 : fiscalYear;
        return {
            Y0: y0,
            Y1: y0 + 1,
            Y2: y0 + 2,
            Y3: y0 + 3,
            Y4: y0 + 4,
        };
    }

    resolveLockedUntilMonth(
        plan: BudgetPlan,
        cycleType: BudgetCycleType,
    ): number {
        if (cycleType === BudgetCycleType.OB) {
            return 0;
        }
        const raw = Number(plan.cycle?.LOCKED_UNTIL_MONTH ?? 0);
        if (!Number.isFinite(raw) || raw < 0) {
            return 0;
        }
        return Math.min(12, Math.floor(raw));
    }

    private assertCanViewPlan(plan: BudgetPlan, actor: BudgetActor): void {
        if (actor.isAccounting || actor.isManagement) {
            return;
        }
        if (!actor.deptId || (plan.DEPT_ID && plan.DEPT_ID !== actor.deptId)) {
            throw new ForbiddenException(
                'Department users can only view plans belonging to their own department',
            );
        }
    }

    private assertCanEditPlan(plan: BudgetPlan, actor: BudgetActor): void {
        if (actor.isAccounting) {
            return;
        }
        if (actor.isManagement) {
            throw new ForbiddenException(
                'Management role has read-only access and cannot import budget plans',
            );
        }
        if (!actor.deptId || plan.DEPT_ID !== actor.deptId) {
            throw new ForbiddenException(
                'Department users can only import plans belonging to their own department',
            );
        }
    }

    private selectWorkspaceCategories(
        plan: BudgetPlan,
        allCategories: BudgetCategory[],
        lines: BudgetLine[],
    ): BudgetCategory[] {
        const byId = new Map<number, BudgetCategory>(
            allCategories.map((c) => [c.ID, c]),
        );
        const includedIds = new Set<number>();

        for (const cat of allCategories) {
            if (!cat.IS_ACTIVE) {
                continue;
            }
            if (
                cat.SCOPE === BudgetCategoryScope.DEPT &&
                plan.DEPT_ID &&
                cat.OWNER_DEPT_ID !== plan.DEPT_ID
            ) {
                continue;
            }
            includedIds.add(cat.ID);
        }

        for (const line of lines) {
            includedIds.add(line.CATEGORY_ID);
        }

        // Ensure all ancestors of included categories are present so tree stays connected
        const queue = Array.from(includedIds);
        while (queue.length > 0) {
            const currentId = queue.pop()!;
            const cat = byId.get(currentId);
            if (cat && cat.PARENT_ID !== null && !includedIds.has(cat.PARENT_ID)) {
                if (byId.has(cat.PARENT_ID)) {
                    includedIds.add(cat.PARENT_ID);
                    queue.push(cat.PARENT_ID);
                }
            }
        }

        return allCategories.filter((c) => includedIds.has(c.ID));
    }

    private buildInitialNode(
        cat: BudgetCategory,
        catLines: BudgetLine[],
        horizon: PlanHorizon,
        cycleType: BudgetCycleType,
        lockedUntilMonth: number,
    ): WorkspaceCategoryNode {
        const byYearMonth = new Map<string, BudgetLine>();
        for (const line of catLines) {
            byYearMonth.set(
                `${line.TARGET_YEAR}:${line.FISCAL_MONTH ?? 'NULL'}`,
                line,
            );
        }

        const isOb = cycleType === BudgetCycleType.OB;

        const buildMonthlyYear = (
            targetYear: number,
            isY0: boolean,
        ): WorkspaceMonthlyYear => {
            const months: WorkspaceMonthCell[] = FISCAL_MONTH_LABELS.map(
                (meta) => {
                    const line = byYearMonth.get(
                        `${targetYear}:${meta.fiscalMonth}`,
                    );
                    return {
                        fiscalMonth: meta.fiscalMonth,
                        calendarMonth: meta.calendarMonth,
                        label: meta.label,
                        isLocked: isY0
                            ? meta.fiscalMonth <= lockedUntilMonth
                            : false,
                        lineId: line?.ID ?? null,
                        amountThb: cat.IS_LEAF
                            ? roundThb(Number(line?.AMOUNT_THB ?? 0))
                            : 0,
                        paymentOffsetMonths: line?.PAYMENT_OFFSET_MONTHS ?? 0,
                        paymentPlans: cat.IS_LEAF
                            ? (line?.paymentPlans ?? []).map((p) => ({
                                  id: p.ID,
                                  paymentFiscalYear: p.PAYMENT_FISCAL_YEAR,
                                  paymentFiscalMonth: p.PAYMENT_FISCAL_MONTH,
                                  paymentAmountThb: roundThb(
                                      Number(p.PAYMENT_AMOUNT_THB ?? 0),
                                  ),
                                  isManualOverride: Boolean(
                                      p.IS_MANUAL_OVERRIDE,
                                  ),
                              }))
                            : [],
                    };
                },
            );

            const totalThb = roundThb(
                months.reduce((sum, m) => sum + m.amountThb, 0),
            );

            if (!isY0) {
                const nullMonthLine = byYearMonth.get(`${targetYear}:NULL`);
                let referenceTotalThb: number | null = null;
                if (cat.IS_LEAF) {
                    if (
                        nullMonthLine?.REFERENCE_TOTAL_THB !== null &&
                        nullMonthLine?.REFERENCE_TOTAL_THB !== undefined
                    ) {
                        referenceTotalThb = roundThb(
                            Number(nullMonthLine.REFERENCE_TOTAL_THB),
                        );
                    } else {
                        const firstRefLine = catLines.find(
                            (l) =>
                                l.TARGET_YEAR === targetYear &&
                                l.REFERENCE_TOTAL_THB !== null &&
                                l.REFERENCE_TOTAL_THB !== undefined,
                        );
                        if (firstRefLine) {
                            referenceTotalThb = roundThb(
                                Number(firstRefLine.REFERENCE_TOTAL_THB),
                            );
                        }
                    }
                }
                return {
                    fiscalYear: targetYear,
                    isEditable: isOb,
                    totalThb,
                    referenceTotalThb,
                    months,
                };
            }

            return {
                fiscalYear: targetYear,
                isEditable: true,
                totalThb,
                months,
            };
        };

        const buildAnnualYear = (targetYear: number): WorkspaceAnnualYear => {
            const line = byYearMonth.get(`${targetYear}:NULL`);
            return {
                fiscalYear: targetYear,
                isEditable: isOb,
                lineId: cat.IS_LEAF ? (line?.ID ?? null) : null,
                amountThb: cat.IS_LEAF
                    ? roundThb(Number(line?.AMOUNT_THB ?? 0))
                    : 0,
                referenceTotalThb:
                    cat.IS_LEAF &&
                    line?.REFERENCE_TOTAL_THB !== null &&
                    line?.REFERENCE_TOTAL_THB !== undefined
                        ? roundThb(Number(line.REFERENCE_TOTAL_THB))
                        : null,
            };
        };

        const Y0 = buildMonthlyYear(horizon.Y0, true);
        const Y1 = buildMonthlyYear(horizon.Y1, false);
        const Y2 = buildAnnualYear(horizon.Y2);
        const Y3 = buildAnnualYear(horizon.Y3);
        const Y4 = buildAnnualYear(horizon.Y4);

        return {
            id: cat.ID,
            mainTypeCode: cat.MAIN_TYPE_CODE,
            parentId: cat.PARENT_ID,
            code: cat.CODE,
            nameTh: cat.NAME_TH,
            nameEn: cat.NAME_EN,
            scope: cat.SCOPE,
            ownerDeptId: cat.OWNER_DEPT_ID,
            isLeaf: cat.IS_LEAF,
            glAccountCode: cat.GL_ACCOUNT_CODE,
            isActive: cat.IS_ACTIVE,
            Y0,
            Y1,
            Y2,
            Y3,
            Y4,
            fiveYearTotalThb: roundThb(
                Y0.totalThb +
                    Y1.totalThb +
                    Y2.amountThb +
                    Y3.amountThb +
                    Y4.amountThb,
            ),
            children: [],
        };
    }

    private rollupCategoryNode(
        node: WorkspaceCategoryNode,
        horizon: PlanHorizon,
        cycleType: BudgetCycleType,
        lockedUntilMonth: number,
    ): void {
        if (node.children.length === 0) {
            return;
        }
        for (const child of node.children) {
            this.rollupCategoryNode(child, horizon, cycleType, lockedUntilMonth);
        }
        const aggregated = this.aggregateNodes(
            node.children,
            horizon,
            cycleType,
            lockedUntilMonth,
        );
        node.Y0 = aggregated.Y0;
        node.Y1 = aggregated.Y1;
        node.Y2 = aggregated.Y2;
        node.Y3 = aggregated.Y3;
        node.Y4 = aggregated.Y4;
        node.fiveYearTotalThb = aggregated.fiveYearTotalThb;
    }

    private aggregateNodes(
        items: Array<{
            Y0: WorkspaceMonthlyYear;
            Y1: WorkspaceMonthlyYear;
            Y2: WorkspaceAnnualYear;
            Y3: WorkspaceAnnualYear;
            Y4: WorkspaceAnnualYear;
        }>,
        horizon: PlanHorizon,
        cycleType: BudgetCycleType,
        lockedUntilMonth: number,
    ): {
        Y0: WorkspaceMonthlyYear;
        Y1: WorkspaceMonthlyYear;
        Y2: WorkspaceAnnualYear;
        Y3: WorkspaceAnnualYear;
        Y4: WorkspaceAnnualYear;
        fiveYearTotalThb: number;
    } {
        const isOb = cycleType === BudgetCycleType.OB;

        const sumMonthlyYear = (
            key: 'Y0' | 'Y1',
            targetYear: number,
            isY0: boolean,
        ): WorkspaceMonthlyYear => {
            const months: WorkspaceMonthCell[] = FISCAL_MONTH_LABELS.map(
                (meta, idx) => {
                    const amountThb = roundThb(
                        items.reduce(
                            (sum, item) =>
                                sum + (item[key].months[idx]?.amountThb ?? 0),
                            0,
                        ),
                    );
                    return {
                        fiscalMonth: meta.fiscalMonth,
                        calendarMonth: meta.calendarMonth,
                        label: meta.label,
                        isLocked: isY0
                            ? meta.fiscalMonth <= lockedUntilMonth
                            : false,
                        lineId: null,
                        amountThb,
                        paymentOffsetMonths: 0,
                        paymentPlans: [],
                    };
                },
            );

            const totalThb = roundThb(
                months.reduce((sum, m) => sum + m.amountThb, 0),
            );

            if (!isY0) {
                let hasRef = false;
                let refSum = 0;
                for (const item of items) {
                    const refVal = item.Y1.referenceTotalThb;
                    if (refVal !== null && refVal !== undefined) {
                        hasRef = true;
                        refSum = roundThb(refSum + refVal);
                    }
                }
                return {
                    fiscalYear: targetYear,
                    isEditable: isOb,
                    totalThb,
                    referenceTotalThb: hasRef ? refSum : null,
                    months,
                };
            }

            return {
                fiscalYear: targetYear,
                isEditable: true,
                totalThb,
                months,
            };
        };

        const sumAnnualYear = (
            key: 'Y2' | 'Y3' | 'Y4',
            targetYear: number,
        ): WorkspaceAnnualYear => {
            const amountThb = roundThb(
                items.reduce((sum, item) => sum + item[key].amountThb, 0),
            );
            let hasRef = false;
            let refSum = 0;
            for (const item of items) {
                const refVal = item[key].referenceTotalThb;
                if (refVal !== null && refVal !== undefined) {
                    hasRef = true;
                    refSum = roundThb(refSum + refVal);
                }
            }
            return {
                fiscalYear: targetYear,
                isEditable: isOb,
                lineId: null,
                amountThb,
                referenceTotalThb: hasRef ? refSum : null,
            };
        };

        const Y0 = sumMonthlyYear('Y0', horizon.Y0, true);
        const Y1 = sumMonthlyYear('Y1', horizon.Y1, false);
        const Y2 = sumAnnualYear('Y2', horizon.Y2);
        const Y3 = sumAnnualYear('Y3', horizon.Y3);
        const Y4 = sumAnnualYear('Y4', horizon.Y4);

        return {
            Y0,
            Y1,
            Y2,
            Y3,
            Y4,
            fiveYearTotalThb: roundThb(
                Y0.totalThb +
                    Y1.totalThb +
                    Y2.amountThb +
                    Y3.amountThb +
                    Y4.amountThb,
            ),
        };
    }

    private lineKey(
        categoryId: number,
        targetYear: number,
        fiscalMonth: number | null,
    ): string {
        return `${categoryId}:${targetYear}:${fiscalMonth ?? 'NULL'}`;
    }
}
