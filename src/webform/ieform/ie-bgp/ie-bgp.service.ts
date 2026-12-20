import {
    BadRequestException,
    ConflictException,
    ForbiddenException,
    Injectable,
    NotFoundException,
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
import { BudgetLine } from 'src/common/Entities/pursys/table/BUDGET_LINES.entity';
import { BudgetPaymentPlan } from 'src/common/Entities/pursys/table/BUDGET_PAYMENT_PLANS.entity';
import { BudgetPlan } from 'src/common/Entities/pursys/table/BUDGET_PLANS.entity';
import {
    IEBGP_FORM,
    IeBgpFormStatus,
} from 'src/common/Entities/webform/table/IEBGP_FORM.entity';
import { IEBGP_FORM_DETAIL } from 'src/common/Entities/webform/table/IEBGP_FORM_DETAIL.entity';
import { IEBGP_PAYMENT_PLAN } from 'src/common/Entities/webform/table/IEBGP_PAYMENT_PLAN.entity';
import { selectEffectivePlan } from 'src/pursys/budget/common/budget-fiscal.util';
import { BudgetActor } from 'src/pursys/budget/common/budget-rbac';
import { BudgetCycleRepository } from 'src/pursys/budget/cycles/budget-cycle.repository';
import {
    BudgetPaymentCalculatorService,
    roundThb,
} from 'src/pursys/budget/plans/budget-payment-calculator.service';
import { BudgetPlanRepository } from 'src/pursys/budget/plans/budget-plan.repository';
import { DoactionFlowService } from 'src/webform/flow/doaction.service';
import { FlowService } from 'src/webform/flow/flow.service';
import { FormCreateService } from 'src/webform/form/create-form.service';
import { FormService } from 'src/webform/form/form.service';
import { FormmstService } from 'src/webform/formmst/formmst.service';
import { IeBgpActionDto } from './dto/action-ie-bgp.dto';
import { ListIeBgpQueryDto } from './dto/ie-bgp-query.dto';
import {
    IeBgpDetailInputDto,
    SaveIeBgpDraftDto,
} from './dto/save-ie-bgp-draft.dto';
import { IeBgpFormKey, IeBgpRepository } from './ie-bgp.repository';

interface NormalizedDetailInput {
    categoryId: number;
    targetYear: number;
    fiscalMonth: number | null;
    budgetAmountThb: number;
    paymentOffsetMonths: number;
    referenceTotalThb: number | null;
    paymentPlans?: Array<{
        paymentFiscalYear: number;
        paymentFiscalMonth: number;
        paymentAmountThb: number;
        isManualOverride: boolean;
    }>;
}

export interface PriorCycleDiffItem {
    categoryId: number;
    targetYear: number;
    fiscalMonth: number | null;
    priorAmountThb: number;
    currentAmountThb: number;
    diffThb: number;
    diffPct: number | null;
}

export interface PriorCycleDiffResult {
    priorPlan: {
        id: number;
        fiscalYear: number;
        cycleType: BudgetCycleType;
        versionNo: number;
    } | null;
    priorTotalThb: number;
    currentTotalThb: number;
    diffThb: number;
    diffPct: number | null;
    items: PriorCycleDiffItem[];
}

@Injectable()
export class IeBgpService {
    constructor(
        private readonly ieBgpRepo: IeBgpRepository,
        private readonly budgetPlanRepo: BudgetPlanRepository,
        private readonly budgetCycleRepo: BudgetCycleRepository,
        private readonly paymentCalculator: BudgetPaymentCalculatorService,
        private readonly formCreateService: FormCreateService,
        private readonly formService: FormService,
        private readonly formmstService: FormmstService,
        private readonly flowService: FlowService,
        private readonly doactionFlowService: DoactionFlowService,
    ) {}

    async listForms(
        query: ListIeBgpQueryDto | undefined,
        actor: BudgetActor,
    ): Promise<IEBGP_FORM[]> {
        if (!actor.isAccounting && !actor.isManagement) {
            if (
                query?.deptId?.trim() &&
                actor.deptId &&
                query.deptId.trim() !== actor.deptId
            ) {
                throw new ForbiddenException(
                    `Department users can only view forms for their own department (${actor.deptId})`,
                );
            }
            if (actor.deptId) {
                return this.ieBgpRepo.findForms({
                    ...query,
                    deptId: actor.deptId,
                });
            }
        }
        return this.ieBgpRepo.findForms(query);
    }

    async getFormDetail(key: IeBgpFormKey) {
        const form = await this.ieBgpRepo.findFormByKey(key, true);
        if (!form) {
            throw new NotFoundException(
                `IEBGP_FORM (${this.formatKey(key)}) not found`,
            );
        }

        const details = form.details ?? [];
        const totalBudgetThb = roundThb(
            details.reduce(
                (sum, d) => sum + Number(d.BUDGET_AMOUNT_THB ?? 0),
                0,
            ),
        );

        const allSlots = details.flatMap((d) =>
            (d.paymentPlans ?? []).map((pp) => ({
                paymentFiscalYear: pp.PAYMENT_FISCAL_YEAR,
                paymentFiscalMonth: pp.PAYMENT_FISCAL_MONTH,
                paymentAmountThb: Number(pp.PAYMENT_AMOUNT_THB ?? 0),
            })),
        );
        const paymentScheduleSummary =
            this.paymentCalculator.summarizeCashOutflow(allSlots);

        const priorCycleDiff = await this.computePriorCycleDiff(form);

        const [flowTree, formNo] = await Promise.all([
            this.flowService
                .getFlowTree(key)
                .catch(() => form.form?.flow ?? []),
            this.formService.getFormno(key).catch(() => null),
        ]);

        const flow =
            Array.isArray(flowTree) && flowTree.length > 0
                ? flowTree
                : (form.form?.flow ?? []);

        return {
            ...form,
            formNo,
            totalBudgetThb,
            paymentScheduleSummary,
            priorCycleDiff,
            flow,
        };
    }

    async saveDraft(dto: SaveIeBgpDraftDto, actor: BudgetActor, ip: string) {
        const cycleId = dto.cycleId ?? dto.CYCLE_ID;
        if (!cycleId) {
            throw new BadRequestException('cycleId is required');
        }

        const cycle = await this.budgetCycleRepo.findCycleById(cycleId);
        if (!cycle) {
            throw new NotFoundException(`Budget cycle #${cycleId} not found`);
        }
        if (cycle.STATUS !== BudgetCycleStatus.OPEN) {
            throw new BadRequestException(
                `Budget cycle #${cycleId} is ${cycle.STATUS} and cannot accept drafts`,
            );
        }

        const fiscalYear = dto.fiscalYear ?? dto.FISCAL_YEAR ?? cycle.FISCAL_YEAR;
        const cycleType = dto.cycleType ?? dto.CYCLE_TYPE ?? cycle.CYCLE_TYPE;
        if (
            fiscalYear !== cycle.FISCAL_YEAR ||
            cycleType !== cycle.CYCLE_TYPE
        ) {
            throw new BadRequestException(
                `Form fiscalYear/cycleType (${fiscalYear}/${cycleType}) must match cycle #${cycle.ID} (${cycle.FISCAL_YEAR}/${cycle.CYCLE_TYPE})`,
            );
        }

        const costCenterId = (dto.costCenterId ?? dto.COST_CENTER_ID ?? '').trim();
        if (!costCenterId) {
            throw new BadRequestException('costCenterId is required');
        }
        const divId = (dto.divId ?? dto.DIV_ID ?? null)?.trim() || null;
        const deptId = (dto.deptId ?? dto.DEPT_ID ?? null)?.trim() || null;
        const remark = dto.remark ?? dto.REMARK ?? null;
        const reqBy = (
            dto.reqBy ??
            dto.REQBY ??
            dto.submittedBy ??
            dto.SUBMITTED_BY ??
            actor.userId ??
            ''
        ).trim();
        const inputBy = (dto.inputBy ?? dto.INPUTBY ?? reqBy).trim();

        const providedKey = this.extractOptionalKey(dto);
        let formKey: IeBgpFormKey;
        let existingForm: IEBGP_FORM | null = null;

        if (providedKey) {
            formKey = providedKey;
            existingForm = await this.ieBgpRepo.findFormByKey(formKey, true);
            if (existingForm && existingForm.STATUS !== IeBgpFormStatus.DRAFT) {
                throw new BadRequestException(
                    `Form (${this.formatKey(formKey)}) is ${existingForm.STATUS}; only DRAFT forms can be modified`,
                );
            }
        } else {
            if (!reqBy) {
                throw new BadRequestException(
                    'reqBy or submittedBy is required when creating a new draft form',
                );
            }
            const formmst =
                await this.formmstService.getFormMasterByVaname('IE-BGP');
            if (!formmst) {
                throw new NotFoundException(
                    "Form master 'IE-BGP' not found in WEBFORM.FORMMST",
                );
            }
            const created = await this.formCreateService.create(
                {
                    NFRMNO: formmst.NNO,
                    VORGNO: formmst.VORGNO,
                    CYEAR: formmst.CYEAR,
                    REQBY: reqBy,
                    INPUTBY: inputBy || reqBy,
                    REMARK: remark ?? '',
                    DRAFT: '0',
                },
                ip,
            );
            if (!created?.status || !created.data) {
                throw new BadRequestException(
                    created?.message?.message ||
                        'Failed to create WEBFORM.FORM draft for IE-BGP',
                );
            }
            formKey = {
                NFRMNO: Number(created.data.NFRMNO),
                VORGNO: String(created.data.VORGNO),
                CYEAR: String(created.data.CYEAR),
                CYEAR2: String(created.data.CYEAR2),
                NRUNNO: Number(created.data.NRUNNO),
            };
        }

        const normalizedDetails = await this.validateAndNormalizeDetails(
            dto.details ?? [],
            cycle,
            deptId,
        );

        const finalDetails = await this.enforceLockedMonthGuard({
            cycle,
            costCenterId,
            incomingDetails: normalizedDetails,
            existingDraftDetails: existingForm?.details ?? [],
            preserveMissingLockedLines: true,
        });

        await this.ieBgpRepo.deletePaymentPlansByFormKey(formKey);
        await this.ieBgpRepo.deleteDetailsByFormKey(formKey);

        await this.ieBgpRepo.saveFormHeader({
            ...formKey,
            CYCLE_ID: cycle.ID,
            FISCAL_YEAR: cycle.FISCAL_YEAR,
            CYCLE_TYPE: cycle.CYCLE_TYPE,
            DIV_ID: divId,
            DEPT_ID: deptId,
            COST_CENTER_ID: costCenterId,
            STATUS: IeBgpFormStatus.DRAFT,
            REMARK: remark,
            SUBMITTED_BY:
                dto.submittedBy ??
                dto.SUBMITTED_BY ??
                existingForm?.SUBMITTED_BY ??
                (reqBy || null),
            SUBMITTED_AT: null,
            APPROVED_AT: null,
        });

        const savedDetails = await this.ieBgpRepo.saveFormDetails(
            finalDetails.map((d) => ({
                ...formKey,
                CATEGORY_ID: d.categoryId,
                TARGET_YEAR: d.targetYear,
                FISCAL_MONTH: d.fiscalMonth,
                BUDGET_AMOUNT_THB: d.budgetAmountThb,
                PAYMENT_OFFSET_MONTHS: d.paymentOffsetMonths,
                REFERENCE_TOTAL_THB: d.referenceTotalThb,
            })),
        );

        const paymentPlansToSave: Partial<IEBGP_PAYMENT_PLAN>[] = [];
        for (let i = 0; i < savedDetails.length; i++) {
            const savedDetail = savedDetails[i];
            const input = finalDetails[i];
            if (savedDetail.FISCAL_MONTH === null) {
                continue;
            }

            const calc = this.paymentCalculator.calculateLinePaymentPlans({
                categoryId: savedDetail.CATEGORY_ID,
                targetYear: savedDetail.TARGET_YEAR,
                fiscalMonth: savedDetail.FISCAL_MONTH,
                amountThb: Number(savedDetail.BUDGET_AMOUNT_THB),
                paymentOffsetMonths: savedDetail.PAYMENT_OFFSET_MONTHS,
                existingPaymentPlans: input.paymentPlans,
            });

            if (
                calc.isManualOverridePreserved ||
                Number(savedDetail.BUDGET_AMOUNT_THB) > 0
            ) {
                for (const slot of calc.paymentPlans) {
                    paymentPlansToSave.push({
                        ...formKey,
                        FORM_DETAIL_ID: savedDetail.ID,
                        PAYMENT_FISCAL_YEAR: slot.paymentFiscalYear,
                        PAYMENT_FISCAL_MONTH: slot.paymentFiscalMonth,
                        PAYMENT_AMOUNT_THB: slot.paymentAmountThb,
                        IS_MANUAL_OVERRIDE: slot.isManualOverride,
                    });
                }
            }
        }

        if (paymentPlansToSave.length > 0) {
            await this.ieBgpRepo.savePaymentPlans(paymentPlansToSave);
        }

        return this.getFormDetail(formKey);
    }

    async submitForm(
        key: IeBgpFormKey,
        dto: IeBgpActionDto,
        actor: BudgetActor,
        ip: string,
    ) {
        const form = await this.ieBgpRepo.findFormByKey(key, true);
        if (!form) {
            throw new NotFoundException(
                `IEBGP_FORM (${this.formatKey(key)}) not found`,
            );
        }
        if (form.STATUS !== IeBgpFormStatus.DRAFT) {
            throw new BadRequestException(
                `Only DRAFT forms can be submitted (current status: ${form.STATUS})`,
            );
        }
        if (!form.details || form.details.length === 0) {
            throw new BadRequestException(
                'Cannot submit budget form without detail lines',
            );
        }

        const cycle = await this.budgetCycleRepo.findCycleById(form.CYCLE_ID);
        if (!cycle) {
            throw new NotFoundException(
                `Budget cycle #${form.CYCLE_ID} not found`,
            );
        }
        if (cycle.STATUS !== BudgetCycleStatus.OPEN) {
            throw new BadRequestException(
                `Budget cycle #${form.CYCLE_ID} is ${cycle.STATUS} and cannot be submitted`,
            );
        }

        // Re-enforce MYR/FYR locked-month guard on submit in case LOCKED_UNTIL_MONTH advanced
        const currentDetails: NormalizedDetailInput[] = form.details.map((d) => ({
            categoryId: d.CATEGORY_ID,
            targetYear: d.TARGET_YEAR,
            fiscalMonth: d.FISCAL_MONTH ?? null,
            budgetAmountThb: roundThb(Number(d.BUDGET_AMOUNT_THB ?? 0)),
            paymentOffsetMonths: Number(d.PAYMENT_OFFSET_MONTHS ?? 0),
            referenceTotalThb:
                d.REFERENCE_TOTAL_THB !== null &&
                d.REFERENCE_TOTAL_THB !== undefined
                    ? roundThb(Number(d.REFERENCE_TOTAL_THB))
                    : null,
            paymentPlans: (d.paymentPlans ?? []).map((pp) => ({
                paymentFiscalYear: pp.PAYMENT_FISCAL_YEAR,
                paymentFiscalMonth: pp.PAYMENT_FISCAL_MONTH,
                paymentAmountThb: roundThb(Number(pp.PAYMENT_AMOUNT_THB ?? 0)),
                isManualOverride: Boolean(pp.IS_MANUAL_OVERRIDE),
            })),
        }));

        await this.enforceLockedMonthGuard({
            cycle,
            costCenterId: form.COST_CENTER_ID,
            incomingDetails: currentDetails,
            existingDraftDetails: [],
            preserveMissingLockedLines: false,
        });

        const empNo = (
            dto.empNo ??
            dto.EMPNO ??
            form.SUBMITTED_BY ??
            actor.userId ??
            ''
        ).trim();
        if (!empNo) {
            throw new BadRequestException(
                'empNo is required to submit budget form',
            );
        }
        const remark = dto.remark ?? dto.REMARK ?? form.REMARK ?? '';

        await this.ieBgpRepo.updateWebformCst(key, '1');
        const actionRes = await this.doactionFlowService.doAction(
            {
                ...key,
                ACTION: 'approve',
                EMPNO: empNo,
                REMARK: remark,
            },
            ip,
        );
        if (actionRes && actionRes.status === false) {
            throw new BadRequestException(
                actionRes.message || 'Failed to initiate Documents Form flow',
            );
        }

        const submittedAt = new Date();
        await this.ieBgpRepo.updateFormStatus(key, IeBgpFormStatus.IN_REVIEW, {
            SUBMITTED_BY: empNo,
            SUBMITTED_AT: submittedAt,
            REMARK: remark || null,
        });

        return this.getFormDetail(key);
    }

    async approveForm(
        key: IeBgpFormKey,
        dto: IeBgpActionDto,
        actor: BudgetActor,
        ip: string,
    ) {
        const form = await this.ieBgpRepo.findFormByKey(key, true);
        if (!form) {
            throw new NotFoundException(
                `IEBGP_FORM (${this.formatKey(key)}) not found`,
            );
        }
        if (form.STATUS !== IeBgpFormStatus.IN_REVIEW) {
            throw new BadRequestException(
                `Only IN_REVIEW forms can be approved (current status: ${form.STATUS})`,
            );
        }

        const empNo = (dto.empNo ?? dto.EMPNO ?? actor.userId ?? '').trim();
        if (!empNo) {
            throw new BadRequestException(
                'empNo is required to approve budget form',
            );
        }
        const remark = dto.remark ?? dto.REMARK ?? '';

        const actionRes = await this.doactionFlowService.doAction(
            {
                ...key,
                ACTION: 'approve',
                EMPNO: empNo,
                REMARK: remark,
            },
            ip,
        );
        if (actionRes && actionRes.status === false) {
            throw new BadRequestException(
                actionRes.message || 'Failed to advance Documents Form flow',
            );
        }

        const cst = await this.formService.getFormStatus(key);
        if (cst !== '2') {
            return {
                formKey: key,
                status: IeBgpFormStatus.IN_REVIEW,
                finalApproved: false,
                flowStatus: cst,
                publishedPlanId: null,
            };
        }

        const alreadyPublished =
            await this.budgetPlanRepo.findPlanBySourceFormKey({
                nfrmno: key.NFRMNO,
                vorgno: key.VORGNO,
                cyear: key.CYEAR,
                cyear2: key.CYEAR2,
                nrunno: key.NRUNNO,
            });
        if (alreadyPublished) {
            throw new ConflictException(
                `Budget plan #${alreadyPublished.ID} already published for form (${this.formatKey(key)})`,
            );
        }

        const approvedAt = new Date();
        await this.ieBgpRepo.updateFormStatus(key, IeBgpFormStatus.APPROVED, {
            APPROVED_AT: approvedAt,
        });

        const latestVersion =
            await this.budgetPlanRepo.findLatestVersionForCycleAndCostCenter(
                form.CYCLE_ID,
                form.COST_CENTER_ID,
            );

        const savedPlan = await this.budgetPlanRepo.savePlan({
            CYCLE_ID: form.CYCLE_ID,
            FISCAL_YEAR: form.FISCAL_YEAR,
            CYCLE_TYPE: form.CYCLE_TYPE,
            DIV_ID: form.DIV_ID,
            DEPT_ID: form.DEPT_ID,
            COST_CENTER_ID: form.COST_CENTER_ID,
            VERSION_NO: latestVersion + 1,
            IS_SNAPSHOT: true,
            SRC_NFRMNO: form.NFRMNO,
            SRC_VORGNO: form.VORGNO,
            SRC_CYEAR: form.CYEAR,
            SRC_CYEAR2: form.CYEAR2,
            SRC_NRUNNO: form.NRUNNO,
            APPROVED_BY: empNo,
            APPROVED_AT: approvedAt,
        });

        const details = form.details ?? [];
        const savedLines = await this.budgetPlanRepo.saveBudgetLines(
            details.map((d) => ({
                PLAN_ID: savedPlan.ID,
                CATEGORY_ID: d.CATEGORY_ID,
                TARGET_YEAR: d.TARGET_YEAR,
                FISCAL_MONTH: d.FISCAL_MONTH,
                AMOUNT_THB: roundThb(Number(d.BUDGET_AMOUNT_THB ?? 0)),
                PAYMENT_OFFSET_MONTHS: Number(d.PAYMENT_OFFSET_MONTHS ?? 0),
                REFERENCE_TOTAL_THB:
                    d.REFERENCE_TOTAL_THB !== null &&
                    d.REFERENCE_TOTAL_THB !== undefined
                        ? roundThb(Number(d.REFERENCE_TOTAL_THB))
                        : null,
            })),
        );

        const paymentPlansToPublish: Partial<BudgetPaymentPlan>[] = [];
        for (let i = 0; i < details.length; i++) {
            const srcDetail = details[i];
            const targetLine = savedLines[i];
            if (!targetLine) {
                continue;
            }
            for (const pp of srcDetail.paymentPlans ?? []) {
                paymentPlansToPublish.push({
                    BUDGET_LINE_ID: targetLine.ID,
                    PAYMENT_FISCAL_YEAR: pp.PAYMENT_FISCAL_YEAR,
                    PAYMENT_FISCAL_MONTH: pp.PAYMENT_FISCAL_MONTH,
                    PAYMENT_AMOUNT_THB: roundThb(
                        Number(pp.PAYMENT_AMOUNT_THB ?? 0),
                    ),
                    IS_MANUAL_OVERRIDE: Boolean(pp.IS_MANUAL_OVERRIDE),
                });
            }
        }

        const savedPaymentPlans =
            await this.budgetPlanRepo.savePaymentPlans(paymentPlansToPublish);

        return {
            formKey: key,
            status: IeBgpFormStatus.APPROVED,
            finalApproved: true,
            flowStatus: cst,
            publishedPlanId: savedPlan.ID,
            versionNo: savedPlan.VERSION_NO,
            isSnapshot: Boolean(savedPlan.IS_SNAPSHOT),
            linesPublished: savedLines.length,
            paymentPlansPublished: savedPaymentPlans.length,
        };
    }

    async rejectForm(
        key: IeBgpFormKey,
        dto: IeBgpActionDto,
        actor: BudgetActor,
        ip: string,
    ) {
        const form = await this.ieBgpRepo.findFormByKey(key, false);
        if (!form) {
            throw new NotFoundException(
                `IEBGP_FORM (${this.formatKey(key)}) not found`,
            );
        }
        if (form.STATUS !== IeBgpFormStatus.IN_REVIEW) {
            throw new BadRequestException(
                `Only IN_REVIEW forms can be rejected (current status: ${form.STATUS})`,
            );
        }

        const empNo = (dto.empNo ?? dto.EMPNO ?? actor.userId ?? '').trim();
        if (!empNo) {
            throw new BadRequestException(
                'empNo is required to reject budget form',
            );
        }
        const remark = dto.remark ?? dto.REMARK ?? '';

        const actionRes = await this.doactionFlowService.doAction(
            {
                ...key,
                ACTION: 'reject',
                EMPNO: empNo,
                REMARK: remark,
            },
            ip,
        );
        if (actionRes && actionRes.status === false) {
            throw new BadRequestException(
                actionRes.message || 'Failed to reject Documents Form flow',
            );
        }

        const nextRemark = remark || form.REMARK || null;
        await this.ieBgpRepo.updateFormStatus(key, IeBgpFormStatus.REJECTED, {
            REMARK: nextRemark,
        });

        return {
            formKey: key,
            status: IeBgpFormStatus.REJECTED,
            rejectedBy: empNo,
            remark: nextRemark,
        };
    }

    // ─── Helpers ───────────────────────────────────────────────────────────────

    private async validateAndNormalizeDetails(
        rawDetails: IeBgpDetailInputDto[],
        cycle: BudgetCycle,
        deptId: string | null,
    ): Promise<NormalizedDetailInput[]> {
        if (!rawDetails || rawDetails.length === 0) {
            throw new BadRequestException(
                'At least one detail line is required',
            );
        }

        const allCategories = await this.budgetPlanRepo.findAllCategories();
        const catMap = new Map<number, BudgetCategory>(
            allCategories.map((c) => [c.ID, c]),
        );

        const y0 =
            cycle.CYCLE_TYPE === BudgetCycleType.OB
                ? cycle.FISCAL_YEAR - 1
                : cycle.FISCAL_YEAR;
        const allowedMonthlyYears =
            cycle.CYCLE_TYPE === BudgetCycleType.OB
                ? new Set([y0, y0 + 1])
                : new Set([y0]);
        const allowedAnnualYears =
            cycle.CYCLE_TYPE === BudgetCycleType.OB
                ? new Set([y0 + 2, y0 + 3, y0 + 4])
                : new Set<number>();

        const seenKeys = new Set<string>();
        const normalized: NormalizedDetailInput[] = [];

        for (const item of rawDetails) {
            const cat = catMap.get(item.categoryId);
            if (!cat) {
                throw new BadRequestException(
                    `Category #${item.categoryId} not found`,
                );
            }
            if (!cat.IS_ACTIVE) {
                throw new BadRequestException(
                    `Category #${item.categoryId} (${cat.CODE}) is inactive`,
                );
            }
            if (!cat.IS_LEAF) {
                throw new BadRequestException(
                    `Category #${item.categoryId} (${cat.CODE}) is not a leaf category`,
                );
            }
            if (
                cat.SCOPE === BudgetCategoryScope.DEPT &&
                deptId &&
                cat.OWNER_DEPT_ID &&
                cat.OWNER_DEPT_ID !== deptId
            ) {
                throw new BadRequestException(
                    `Category #${item.categoryId} belongs to department ${cat.OWNER_DEPT_ID}, not ${deptId}`,
                );
            }

            const fiscalMonth = item.fiscalMonth ?? null;
            if (fiscalMonth !== null) {
                if (!allowedMonthlyYears.has(item.targetYear)) {
                    throw new BadRequestException(
                        `Monthly detail for targetYear=${item.targetYear} is not allowed in ${cycle.CYCLE_TYPE} cycle FY${cycle.FISCAL_YEAR}`,
                    );
                }
            } else {
                if (!allowedAnnualYears.has(item.targetYear)) {
                    throw new BadRequestException(
                        `Annual detail (fiscalMonth=null) for targetYear=${item.targetYear} is not allowed in ${cycle.CYCLE_TYPE} cycle FY${cycle.FISCAL_YEAR}`,
                    );
                }
            }

            const budgetAmountThb = roundThb(Number(item.budgetAmountThb));
            if (Number.isNaN(budgetAmountThb) || budgetAmountThb < 0) {
                throw new BadRequestException(
                    'budgetAmountThb must be a non-negative number',
                );
            }

            const key = this.detailKey(
                item.categoryId,
                item.targetYear,
                fiscalMonth,
            );
            if (seenKeys.has(key)) {
                throw new BadRequestException(
                    `Duplicate detail line for categoryId=${item.categoryId}, targetYear=${item.targetYear}, fiscalMonth=${fiscalMonth ?? 'NULL'}`,
                );
            }
            seenKeys.add(key);

            normalized.push({
                categoryId: item.categoryId,
                targetYear: item.targetYear,
                fiscalMonth,
                budgetAmountThb,
                paymentOffsetMonths: item.paymentOffsetMonths ?? 0,
                referenceTotalThb:
                    item.referenceTotalThb !== undefined &&
                    item.referenceTotalThb !== null
                        ? roundThb(Number(item.referenceTotalThb))
                        : null,
                paymentPlans: item.paymentPlans?.map((pp) => ({
                    paymentFiscalYear: pp.paymentFiscalYear,
                    paymentFiscalMonth: pp.paymentFiscalMonth,
                    paymentAmountThb: roundThb(Number(pp.paymentAmountThb)),
                    isManualOverride: Boolean(pp.isManualOverride ?? true),
                })),
            });
        }

        return normalized;
    }

    private async enforceLockedMonthGuard(params: {
        cycle: BudgetCycle;
        costCenterId: string;
        incomingDetails: NormalizedDetailInput[];
        existingDraftDetails: IEBGP_FORM_DETAIL[];
        preserveMissingLockedLines: boolean;
    }): Promise<NormalizedDetailInput[]> {
        const {
            cycle,
            costCenterId,
            incomingDetails,
            existingDraftDetails,
            preserveMissingLockedLines,
        } = params;

        const isReviewCycle =
            cycle.CYCLE_TYPE === BudgetCycleType.MYR ||
            cycle.CYCLE_TYPE === BudgetCycleType.FYR;
        const lockedUntil = Math.min(
            12,
            Math.max(0, Math.floor(Number(cycle.LOCKED_UNTIL_MONTH ?? 0))),
        );

        if (!isReviewCycle || lockedUntil === 0) {
            return incomingDetails;
        }

        const approvedPlans =
            await this.budgetPlanRepo.findApprovedPlansByFiscalYearAndCostCenter(
                cycle.FISCAL_YEAR,
                costCenterId,
            );
        const baselinePlan = this.selectPriorApprovedPlanForReview(
            approvedPlans,
            cycle.CYCLE_TYPE,
        );

        const baselineMap = new Map<
            string,
            {
                categoryId: number;
                targetYear: number;
                fiscalMonth: number;
                amountThb: number;
                offsetMonths: number;
                referenceTotalThb: number | null;
                paymentPlans?: NormalizedDetailInput['paymentPlans'];
            }
        >();

        if (baselinePlan) {
            for (const line of baselinePlan.lines ?? []) {
                if (
                    line.TARGET_YEAR === cycle.FISCAL_YEAR &&
                    line.FISCAL_MONTH !== null &&
                    line.FISCAL_MONTH >= 1 &&
                    line.FISCAL_MONTH <= lockedUntil
                ) {
                    baselineMap.set(
                        this.detailKey(
                            line.CATEGORY_ID,
                            line.TARGET_YEAR,
                            line.FISCAL_MONTH,
                        ),
                        {
                            categoryId: line.CATEGORY_ID,
                            targetYear: line.TARGET_YEAR,
                            fiscalMonth: line.FISCAL_MONTH,
                            amountThb: roundThb(Number(line.AMOUNT_THB ?? 0)),
                            offsetMonths: Number(line.PAYMENT_OFFSET_MONTHS ?? 0),
                            referenceTotalThb:
                                line.REFERENCE_TOTAL_THB !== null &&
                                line.REFERENCE_TOTAL_THB !== undefined
                                    ? roundThb(Number(line.REFERENCE_TOTAL_THB))
                                    : null,
                            paymentPlans: (line.paymentPlans ?? []).map((pp) => ({
                                paymentFiscalYear: pp.PAYMENT_FISCAL_YEAR,
                                paymentFiscalMonth: pp.PAYMENT_FISCAL_MONTH,
                                paymentAmountThb: roundThb(
                                    Number(pp.PAYMENT_AMOUNT_THB ?? 0),
                                ),
                                isManualOverride: Boolean(pp.IS_MANUAL_OVERRIDE),
                            })),
                        },
                    );
                }
            }
        } else if (existingDraftDetails.length > 0 && preserveMissingLockedLines) {
            for (const line of existingDraftDetails) {
                if (
                    line.TARGET_YEAR === cycle.FISCAL_YEAR &&
                    line.FISCAL_MONTH !== null &&
                    line.FISCAL_MONTH >= 1 &&
                    line.FISCAL_MONTH <= lockedUntil
                ) {
                    baselineMap.set(
                        this.detailKey(
                            line.CATEGORY_ID,
                            line.TARGET_YEAR,
                            line.FISCAL_MONTH,
                        ),
                        {
                            categoryId: line.CATEGORY_ID,
                            targetYear: line.TARGET_YEAR,
                            fiscalMonth: line.FISCAL_MONTH,
                            amountThb: roundThb(
                                Number(line.BUDGET_AMOUNT_THB ?? 0),
                            ),
                            offsetMonths: Number(line.PAYMENT_OFFSET_MONTHS ?? 0),
                            referenceTotalThb:
                                line.REFERENCE_TOTAL_THB !== null &&
                                line.REFERENCE_TOTAL_THB !== undefined
                                    ? roundThb(Number(line.REFERENCE_TOTAL_THB))
                                    : null,
                            paymentPlans: (line.paymentPlans ?? []).map((pp) => ({
                                paymentFiscalYear: pp.PAYMENT_FISCAL_YEAR,
                                paymentFiscalMonth: pp.PAYMENT_FISCAL_MONTH,
                                paymentAmountThb: roundThb(
                                    Number(pp.PAYMENT_AMOUNT_THB ?? 0),
                                ),
                                isManualOverride: Boolean(pp.IS_MANUAL_OVERRIDE),
                            })),
                        },
                    );
                }
            }
        }

        const incomingKeys = new Set<string>();
        for (const item of incomingDetails) {
            if (
                item.targetYear === cycle.FISCAL_YEAR &&
                item.fiscalMonth !== null &&
                item.fiscalMonth <= lockedUntil
            ) {
                const key = this.detailKey(
                    item.categoryId,
                    item.targetYear,
                    item.fiscalMonth,
                );
                incomingKeys.add(key);
                const baseline = baselineMap.get(key);
                const baselineAmount = baseline?.amountThb ?? 0;
                const baselineOffset = baseline?.offsetMonths ?? 0;

                if (
                    this.toCents(item.budgetAmountThb) !==
                        this.toCents(baselineAmount) ||
                    item.paymentOffsetMonths !== baselineOffset
                ) {
                    throw new BadRequestException(
                        `Fiscal month M${item.fiscalMonth} is locked in ${cycle.CYCLE_TYPE} cycle (LOCKED_UNTIL_MONTH=${lockedUntil}) and cannot be edited`,
                    );
                }
            }
        }

        if (!preserveMissingLockedLines) {
            for (const [key, baseline] of baselineMap.entries()) {
                if (
                    !incomingKeys.has(key) &&
                    (this.toCents(baseline.amountThb) !== 0 ||
                        baseline.offsetMonths !== 0)
                ) {
                    throw new BadRequestException(
                        `Fiscal month M${baseline.fiscalMonth} (categoryId=${baseline.categoryId}) is locked in ${cycle.CYCLE_TYPE} cycle (LOCKED_UNTIL_MONTH=${lockedUntil}) and cannot be deleted or omitted`,
                    );
                }
            }
            return incomingDetails;
        }

        const merged = [...incomingDetails];
        for (const [key, baseline] of baselineMap.entries()) {
            if (!incomingKeys.has(key)) {
                merged.push({
                    categoryId: baseline.categoryId,
                    targetYear: baseline.targetYear,
                    fiscalMonth: baseline.fiscalMonth,
                    budgetAmountThb: baseline.amountThb,
                    paymentOffsetMonths: baseline.offsetMonths,
                    referenceTotalThb: baseline.referenceTotalThb,
                    paymentPlans: baseline.paymentPlans,
                });
            }
        }
        return merged;
    }

    private selectPriorApprovedPlanForReview(
        plans: BudgetPlan[],
        currentCycleType: BudgetCycleType,
    ): BudgetPlan | null {
        if (currentCycleType === BudgetCycleType.MYR) {
            return selectEffectivePlan(plans, BudgetCycleType.OB);
        }
        if (currentCycleType === BudgetCycleType.FYR) {
            return (
                selectEffectivePlan(plans, BudgetCycleType.MYR) ??
                selectEffectivePlan(plans, BudgetCycleType.OB)
            );
        }
        return null;
    }

    private async computePriorCycleDiff(
        form: IEBGP_FORM,
    ): Promise<PriorCycleDiffResult> {
        let priorPlan: BudgetPlan | null = null;
        if (form.CYCLE_TYPE === BudgetCycleType.OB) {
            const prevYearPlans =
                await this.budgetPlanRepo.findApprovedPlansByFiscalYearAndCostCenter(
                    form.FISCAL_YEAR - 1,
                    form.COST_CENTER_ID,
                );
            priorPlan =
                selectEffectivePlan(prevYearPlans, BudgetCycleType.OB) ??
                selectEffectivePlan(prevYearPlans);
        } else {
            const sameYearPlans =
                await this.budgetPlanRepo.findApprovedPlansByFiscalYearAndCostCenter(
                    form.FISCAL_YEAR,
                    form.COST_CENTER_ID,
                );
            priorPlan = this.selectPriorApprovedPlanForReview(
                sameYearPlans,
                form.CYCLE_TYPE,
            );
        }

        const currentMap = new Map<
            string,
            {
                categoryId: number;
                targetYear: number;
                fiscalMonth: number | null;
                amountThb: number;
            }
        >();
        for (const d of form.details ?? []) {
            const key = this.detailKey(
                d.CATEGORY_ID,
                d.TARGET_YEAR,
                d.FISCAL_MONTH ?? null,
            );
            currentMap.set(key, {
                categoryId: d.CATEGORY_ID,
                targetYear: d.TARGET_YEAR,
                fiscalMonth: d.FISCAL_MONTH ?? null,
                amountThb: roundThb(Number(d.BUDGET_AMOUNT_THB ?? 0)),
            });
        }

        const priorMap = new Map<
            string,
            {
                categoryId: number;
                targetYear: number;
                fiscalMonth: number | null;
                amountThb: number;
            }
        >();
        for (const line of priorPlan?.lines ?? []) {
            const key = this.detailKey(
                line.CATEGORY_ID,
                line.TARGET_YEAR,
                line.FISCAL_MONTH ?? null,
            );
            priorMap.set(key, {
                categoryId: line.CATEGORY_ID,
                targetYear: line.TARGET_YEAR,
                fiscalMonth: line.FISCAL_MONTH ?? null,
                amountThb: roundThb(Number(line.AMOUNT_THB ?? 0)),
            });
        }

        const allKeys = new Set([...currentMap.keys(), ...priorMap.keys()]);
        const items: PriorCycleDiffItem[] = [];
        let priorTotalThb = 0;
        let currentTotalThb = 0;

        for (const key of allKeys) {
            const cur = currentMap.get(key);
            const pri = priorMap.get(key);
            const meta = cur ?? pri!;
            const priorAmountThb = pri?.amountThb ?? 0;
            const currentAmountThb = cur?.amountThb ?? 0;
            const diffThb = roundThb(currentAmountThb - priorAmountThb);
            const diffPct =
                priorAmountThb !== 0
                    ? roundThb((diffThb / priorAmountThb) * 100)
                    : null;

            priorTotalThb = roundThb(priorTotalThb + priorAmountThb);
            currentTotalThb = roundThb(currentTotalThb + currentAmountThb);

            items.push({
                categoryId: meta.categoryId,
                targetYear: meta.targetYear,
                fiscalMonth: meta.fiscalMonth,
                priorAmountThb,
                currentAmountThb,
                diffThb,
                diffPct,
            });
        }

        items.sort(
            (a, b) =>
                a.categoryId - b.categoryId ||
                a.targetYear - b.targetYear ||
                (a.fiscalMonth ?? 0) - (b.fiscalMonth ?? 0),
        );

        const totalDiffThb = roundThb(currentTotalThb - priorTotalThb);
        const totalDiffPct =
            priorTotalThb !== 0
                ? roundThb((totalDiffThb / priorTotalThb) * 100)
                : null;

        return {
            priorPlan: priorPlan
                ? {
                      id: priorPlan.ID,
                      fiscalYear: priorPlan.FISCAL_YEAR,
                      cycleType: priorPlan.cycle?.CYCLE_TYPE ?? priorPlan.CYCLE_TYPE,
                      versionNo: priorPlan.VERSION_NO,
                  }
                : null,
            priorTotalThb,
            currentTotalThb,
            diffThb: totalDiffThb,
            diffPct: totalDiffPct,
            items,
        };
    }

    private extractOptionalKey(dto: SaveIeBgpDraftDto): IeBgpFormKey | null {
        const nfrmno = dto.nfrmno ?? dto.NFRMNO ?? dto.nno;
        const vorgno = dto.vorgno ?? dto.VORGNO;
        const cyear = dto.cyear ?? dto.CYEAR;
        const cyear2 = dto.cyear2 ?? dto.CYEAR2;
        const nrunno = dto.nrunno ?? dto.NRUNNO ?? dto.runno;

        const fields = [nfrmno, vorgno, cyear, cyear2, nrunno];
        const definedCount = fields.filter(
            (v) => v !== undefined && v !== null && String(v).trim() !== '',
        ).length;

        if (definedCount === 0) {
            return null;
        }
        if (definedCount < 5) {
            throw new BadRequestException(
                'When updating an existing draft, all 5 form key fields (nfrmno/nno, vorgno, cyear, cyear2, nrunno/runno) must be provided',
            );
        }

        return {
            NFRMNO: Number(nfrmno),
            VORGNO: String(vorgno).trim(),
            CYEAR: String(cyear).trim(),
            CYEAR2: String(cyear2).trim(),
            NRUNNO: Number(nrunno),
        };
    }

    private detailKey(
        categoryId: number,
        targetYear: number,
        fiscalMonth: number | null,
    ): string {
        return `${categoryId}:${targetYear}:${fiscalMonth ?? 'NULL'}`;
    }

    private toCents(amount: number): number {
        return Math.round(amount * 100);
    }

    private formatKey(key: IeBgpFormKey): string {
        return `${key.NFRMNO}/${key.VORGNO}/${key.CYEAR}/${key.CYEAR2}/${key.NRUNNO}`;
    }
}
