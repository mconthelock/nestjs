import {
    BadRequestException,
    ConflictException,
    ForbiddenException,
    Injectable,
    Logger,
    NotFoundException,
    Optional,
} from '@nestjs/common';
import { BudgetRefDocType } from 'src/common/Entities/pursys/table/BUDGET_TRANSACTIONS.entity';
import {
    PrApprovalGroup,
    PurchaseRequisition,
    PurchaseRequisitionStatus,
} from 'src/common/Entities/pursys/table/PURCHASE_REQUISITIONS.entity';
import { PurchaseRequisitionItem } from 'src/common/Entities/pursys/table/PURCHASE_REQUISITION_ITEMS.entity';
import {
    PrLogEventType,
    PrLogSourceApp,
} from 'src/common/Entities/pursys/table/PURCHASE_REQUISITION_LOGS.entity';
import {
    Quotation,
    QuotationStatus,
} from 'src/common/Entities/pursys/table/QUOTATIONS.entity';
import { BudgetRole } from 'src/pursys/budget/common/budget-rbac';
import { calendarDateToFiscalPeriod } from 'src/pursys/budget/common/budget-fiscal.util';
import {
    BudgetControlService,
    YtdControlCheckResult,
} from 'src/pursys/budget/control/budget-control.service';
import { BudgetTransactionsService } from 'src/pursys/budget/transactions/budget-transactions.service';
import { FormCreateService } from 'src/webform/form/create-form.service';
import { FormService } from 'src/webform/form/form.service';
import { FormLinkService } from 'src/webform/form-link/form-link.service';
import { FlowService } from 'src/webform/flow/flow.service';
import { DoactionFlowService } from 'src/webform/flow/doaction.service';
import {
    CreatePurchaseRequisitionDto,
    CreatePurchaseRequisitionItemDto,
} from './dto/create-purchase-requisition.dto';
import { UpdatePurchaseRequisitionDto } from './dto/update-purchase-requisition.dto';
import { QueryPurchaseRequisitionDto } from './dto/query-purchase-requisition.dto';
import {
    ByFormQueryDto,
    CancelPrDto,
    PreviewApprovalDto,
    RecreatePrDto,
    ResubmitPrDto,
    SubmitPrDto,
} from './dto/pr-action.dto';
import {
    PrApprovalResolverService,
    ResolvedThreeGroupFlow,
} from './pr-approval-resolver.service';
import {
    PurchaseRequisitionsRepository,
    WebformKey,
} from './purchase-requisitions.repository';

export const PUR_PR_VANAME = 'PUR-PR';
export const PR_BUDGET_REQ_FORM_THRESHOLD_THB = 100000;
export const PR_SPLIT_CHECK_WINDOW_DAYS = 30;

export interface PrSplitRelatedItem {
    ID: number;
    PR_NO: string;
    FORM_NO: string | null;
    PR_DATE: string;
    STATUS: PurchaseRequisitionStatus;
    QUOTATION_NO: string;
    VENDOR_CODE: string;
    REQUESTER_EMPNO: string;
    TOTAL_AMOUNT_THB: number;
    BUDGET_REQ_FORM_NO: string | null;
    matchReason: 'SAME_QUOTATION' | 'SAME_COST_CENTER_VENDOR';
}

export interface PrSplitWarning {
    isSuspectedSplit: boolean;
    thresholdThb: number;
    windowDays: number;
    currentPrAmountThb: number;
    combinedTotalThb: number;
    relatedPrs: PrSplitRelatedItem[];
}

export interface PrPermissions {
    canEdit: boolean;
    canSubmit: boolean;
    canResubmit: boolean;
    canCancel: boolean;
    canRecreate: boolean;
    canApprove: boolean;
}

export interface PrDetailResponse {
    pr: PurchaseRequisition;
    isQuotationExpired: boolean;
    formUrl: string | null;
    flowTree: any[];
    permissions: PrPermissions;
    splitPrWarning: PrSplitWarning | null;
}

@Injectable()
export class PurchaseRequisitionsService {
    private readonly logger = new Logger(PurchaseRequisitionsService.name);

    constructor(
        private readonly prRepo: PurchaseRequisitionsRepository,
        private readonly approvalResolver: PrApprovalResolverService,
        private readonly budgetControlService: BudgetControlService,
        private readonly budgetTxService: BudgetTransactionsService,
        private readonly formCreateService: FormCreateService,
        private readonly formService: FormService,
        private readonly flowService: FlowService,
        private readonly doactionFlowService: DoactionFlowService,
        @Optional()
        private readonly formLinkService?: FormLinkService,
    ) {}

    private getTodayIso(): string {
        return new Date().toISOString().slice(0, 10);
    }

    private roundMoney(value: number): number {
        return Math.round((value + Number.EPSILON) * 100) / 100;
    }

    private toSystemBudgetActor(empno: string, deptId?: string | null) {
        return {
            userId: empno,
            roles: [BudgetRole.ACCOUNTING],
            isAccounting: true,
            isManagement: false,
            deptId: deptId ?? null,
        };
    }

    private extractFormKey(pr: PurchaseRequisition): WebformKey | null {
        if (
            pr.FORM_NFRMNO === null ||
            pr.FORM_VORGNO === null ||
            pr.FORM_CYEAR === null ||
            pr.FORM_CYEAR2 === null ||
            pr.FORM_NRUNNO === null
        ) {
            return null;
        }
        return {
            NFRMNO: Number(pr.FORM_NFRMNO),
            VORGNO: String(pr.FORM_VORGNO),
            CYEAR: String(pr.FORM_CYEAR),
            CYEAR2: String(pr.FORM_CYEAR2),
            NRUNNO: Number(pr.FORM_NRUNNO),
        };
    }

    private buildFormUrl(
        baseUrl: string | null | undefined,
        key: WebformKey | null,
    ): string | null {
        if (!key) return null;
        const page =
            baseUrl || 'http://localhost/form/purform/PUR-PR/form/main';
        const sep = page.includes('?') ? '&' : '?';
        return `${page}${sep}no=${key.NFRMNO}&orgNo=${key.VORGNO}&y=${key.CYEAR}&y2=${key.CYEAR2}&runNo=${key.NRUNNO}`;
    }

    private async syncBudgetReqFormLink(
        prFormNo?: string | null,
        budgetReqFormNo?: string | null,
    ): Promise<void> {
        const vform1 = String(prFormNo ?? '').trim();
        const vform2 = String(budgetReqFormNo ?? '').trim();
        if (!this.formLinkService || !vform1) return;

        await this.formLinkService.delete(vform1);
        if (vform2) {
            await this.formLinkService.create({
                VFORM1: vform1,
                VFORM2: vform2,
            });
        }
    }

    private assertBudgetReqFormIfRequired(
        totalAmountThb: number,
        budgetReqFormNo?: string | null,
    ): void {
        if (
            Number(totalAmountThb) >= PR_BUDGET_REQ_FORM_THRESHOLD_THB &&
            !String(budgetReqFormNo ?? '').trim()
        ) {
            throw new BadRequestException(
                'ยอดเงินรวมตั้งแต่ 100,000 บาทขึ้นไป กรุณาระบุเลขที่ Budget Requisition Form ก่อนส่งอนุมัติ',
            );
        }
    }

    private assertQuotationValid(quotation: Quotation, checkDateIso: string) {
        if (quotation.STATUS !== QuotationStatus.APPROVED) {
            throw new BadRequestException(
                `Quotation '${quotation.QUOTATION_NO}' must be APPROVED before opening/submitting a PR (current: ${quotation.STATUS})`,
            );
        }
        if (
            checkDateIso < quotation.VALID_FROM ||
            checkDateIso > quotation.VALID_TO
        ) {
            throw new BadRequestException(
                `Quotation '${quotation.QUOTATION_NO}' is expired or not yet valid on ${checkDateIso} (valid: ${quotation.VALID_FROM} to ${quotation.VALID_TO})`,
            );
        }
    }

    private async buildValidatedItems(params: {
        quotation: Quotation;
        items: CreatePurchaseRequisitionItemDto[];
        exchangeRate: number;
        prDateIso: string;
        headerRequiredDate: string;
    }): Promise<{
        currencyCode: string;
        subtotalAmount: number;
        totalAmountThb: number;
        normalizedItems: Partial<PurchaseRequisitionItem>[];
    }> {
        const qtItemMap = new Map(
            (params.quotation.items ?? []).map((qi) => [qi.ID, qi]),
        );

        const budgetLines = await this.prRepo.findBudgetLinesByIds(
            params.items.map((i) => i.BUDGET_LINE_ID),
        );
        const budgetLineMap = new Map(budgetLines.map((b) => [b.ID, b]));
        const { fiscalYear: prFiscalYear } = calendarDateToFiscalPeriod(
            params.prDateIso,
        );

        let currencyCode = 'THB';
        let subtotalAmount = 0;
        let totalAmountThb = 0;
        const normalizedItems: Partial<PurchaseRequisitionItem>[] = [];

        params.items.forEach((dtoItem, idx) => {
            const qtItem = qtItemMap.get(dtoItem.QUOTATION_ITEM_ID);
            if (!qtItem) {
                throw new BadRequestException(
                    `Quotation item #${dtoItem.QUOTATION_ITEM_ID} does not belong to quotation '${params.quotation.QUOTATION_NO}'`,
                );
            }
            const qty = Number(dtoItem.QUANTITY);
            const minQty = Number(qtItem.MIN_QUANTITY ?? 1);
            if (qty < minQty) {
                throw new BadRequestException(
                    `Line ${idx + 1}: quantity (${qty}) must be at least MOQ (${minQty}) for quotation item #${qtItem.ID}`,
                );
            }

            const budgetLine = budgetLineMap.get(dtoItem.BUDGET_LINE_ID);
            if (!budgetLine) {
                throw new BadRequestException(
                    `Line ${idx + 1}: budget line #${dtoItem.BUDGET_LINE_ID} not found`,
                );
            }
            if (
                budgetLine.plan &&
                Number(budgetLine.plan.FISCAL_YEAR) !== prFiscalYear
            ) {
                throw new BadRequestException(
                    `Line ${idx + 1}: budget line #${budgetLine.ID} belongs to FY${budgetLine.plan.FISCAL_YEAR}, which does not match PR fiscal year FY${prFiscalYear}`,
                );
            }

            const itemCurrency = qtItem.CURRENCY_CODE || 'THB';
            if (idx === 0) {
                currencyCode = itemCurrency;
            }
            const unitPrice = Number(qtItem.UNIT_PRICE);
            const lineTotal = this.roundMoney(qty * unitPrice);
            const lineTotalThb = this.roundMoney(
                lineTotal * Number(params.exchangeRate || 1),
            );

            subtotalAmount = this.roundMoney(subtotalAmount + lineTotal);
            totalAmountThb = this.roundMoney(totalAmountThb + lineTotalThb);

            const resolvedVendorCode =
                dtoItem.VENDOR_CODE?.trim() ||
                qtItem.VENDOR_CODE?.trim() ||
                params.quotation.VENDOR_CODE;
            const resolvedVendorName =
                dtoItem.VENDOR_NAME?.trim() ||
                qtItem.VENDOR_NAME?.trim() ||
                (resolvedVendorCode === params.quotation.VENDOR_CODE
                    ? params.quotation.VENDOR_NAME
                    : null);

            normalizedItems.push({
                LINE_NO: idx + 1,
                QUOTATION_ITEM_ID: qtItem.ID,
                PRODUCT_ID: qtItem.PRODUCT_ID,
                VENDOR_CODE: resolvedVendorCode,
                VENDOR_NAME: resolvedVendorName,
                SKU_SNAPSHOT: qtItem.product?.SKU || `PROD-${qtItem.PRODUCT_ID}`,
                PRODUCT_NAME_SNAPSHOT:
                    qtItem.product?.NAME || `Product #${qtItem.PRODUCT_ID}`,
                UNIT_CODE: qtItem.UNIT_CODE,
                QUANTITY: qty,
                UNIT_PRICE: unitPrice,
                CURRENCY_CODE: itemCurrency,
                LINE_TOTAL: lineTotal,
                LINE_TOTAL_THB: lineTotalThb,
                LEAD_TIME_DAYS: qtItem.LEAD_TIME_DAYS ?? 0,
                REQUIRED_DATE:
                    dtoItem.REQUIRED_DATE || params.headerRequiredDate,
                BUDGET_LINE_ID: budgetLine.ID,
                PO_ORDERED_QTY: 0,
                REMARKS: dtoItem.REMARKS?.trim() || null,
            });
        });

        return {
            currencyCode,
            subtotalAmount,
            totalAmountThb,
            normalizedItems,
        };
    }

    private computeDiffSummary(
        before: PurchaseRequisition,
        after: {
            COST_CENTER_ID: string;
            REQUIRED_DATE: string;
            PURPOSE: string;
            TOTAL_AMOUNT_THB: number;
            items: Partial<PurchaseRequisitionItem>[];
        },
    ): Record<string, any> {
        const changes: Record<string, any> = {};
        if (before.COST_CENTER_ID !== after.COST_CENTER_ID) {
            changes.costCenter = {
                from: before.COST_CENTER_ID,
                to: after.COST_CENTER_ID,
            };
        }
        if (before.REQUIRED_DATE !== after.REQUIRED_DATE) {
            changes.requiredDate = {
                from: before.REQUIRED_DATE,
                to: after.REQUIRED_DATE,
            };
        }
        if (before.PURPOSE !== after.PURPOSE) {
            changes.purpose = { from: before.PURPOSE, to: after.PURPOSE };
        }
        if (Number(before.TOTAL_AMOUNT_THB) !== Number(after.TOTAL_AMOUNT_THB)) {
            changes.totalAmountThb = {
                from: Number(before.TOTAL_AMOUNT_THB),
                to: Number(after.TOTAL_AMOUNT_THB),
            };
        }
        const beforeItems = (before.items ?? []).map((i) => ({
            lineNo: i.LINE_NO,
            quotationItemId: i.QUOTATION_ITEM_ID,
            qty: Number(i.QUANTITY),
            budgetLineId: i.BUDGET_LINE_ID,
            lineTotalThb: Number(i.LINE_TOTAL_THB),
        }));
        const afterItems = after.items.map((i) => ({
            lineNo: i.LINE_NO,
            quotationItemId: i.QUOTATION_ITEM_ID,
            qty: Number(i.QUANTITY),
            budgetLineId: i.BUDGET_LINE_ID,
            lineTotalThb: Number(i.LINE_TOTAL_THB),
        }));
        if (JSON.stringify(beforeItems) !== JSON.stringify(afterItems)) {
            changes.items = { from: beforeItems, to: afterItems };
        }
        return changes;
    }

    async findAll(query: QueryPurchaseRequisitionDto = {}) {
        const todayIso = this.getTodayIso();
        const [items, kpi] = await Promise.all([
            this.prRepo.findAll(query),
            this.prRepo.getKpiCounts({
                requesterEmpno: query.requesterEmpno,
                costCenterId: query.costCenterId,
                divId: query.divId,
                deptId: query.deptId,
            }),
        ]);
        return {
            kpi,
            items: items.map((pr) => ({
                ...pr,
                isQuotationExpired: todayIso > pr.QUOTATION_VALID_TO,
            })),
        };
    }

    private shiftIsoDate(isoDate: string, deltaDays: number): string {
        const base = new Date(`${isoDate}T00:00:00Z`);
        if (Number.isNaN(base.getTime())) return isoDate;
        base.setUTCDate(base.getUTCDate() + deltaDays);
        return base.toISOString().slice(0, 10);
    }

    private async detectSplitPrWarning(
        pr: PurchaseRequisition,
    ): Promise<PrSplitWarning | null> {
        const currentAmount = Number(pr.TOTAL_AMOUNT_THB || 0);
        if (
            currentAmount >= PR_BUDGET_REQ_FORM_THRESHOLD_THB ||
            String(pr.BUDGET_REQ_FORM_NO ?? '').trim().length > 0
        ) {
            return null;
        }
        if (typeof this.prRepo.findRelatedActivePrsForSplitCheck !== 'function') {
            return null;
        }

        const anchorDate = pr.PR_DATE || this.getTodayIso();
        const related: PurchaseRequisition[] = await this.prRepo
            .findRelatedActivePrsForSplitCheck({
                excludeId: pr.ID,
                quotationId: pr.QUOTATION_ID,
                costCenterId: pr.COST_CENTER_ID,
                vendorCode: pr.VENDOR_CODE,
                dateFrom: this.shiftIsoDate(
                    anchorDate,
                    -PR_SPLIT_CHECK_WINDOW_DAYS,
                ),
                dateTo: this.shiftIsoDate(
                    anchorDate,
                    PR_SPLIT_CHECK_WINDOW_DAYS,
                ),
            })
            .catch((): PurchaseRequisition[] => []);

        if (!related.length) return null;

        let relatedSum = 0;
        for (const r of related) {
            relatedSum += Number(r.TOTAL_AMOUNT_THB || 0);
        }
        const combinedTotalThb = this.roundMoney(currentAmount + relatedSum);
        if (combinedTotalThb < PR_BUDGET_REQ_FORM_THRESHOLD_THB) {
            return null;
        }

        return {
            isSuspectedSplit: true,
            thresholdThb: PR_BUDGET_REQ_FORM_THRESHOLD_THB,
            windowDays: PR_SPLIT_CHECK_WINDOW_DAYS,
            currentPrAmountThb: currentAmount,
            combinedTotalThb,
            relatedPrs: related.map((r): PrSplitRelatedItem => ({
                ID: r.ID,
                PR_NO: r.PR_NO,
                FORM_NO: r.FORM_NO ?? null,
                PR_DATE: r.PR_DATE,
                STATUS: r.STATUS,
                QUOTATION_NO: r.QUOTATION_NO,
                VENDOR_CODE: r.VENDOR_CODE,
                REQUESTER_EMPNO: r.REQUESTER_EMPNO,
                TOTAL_AMOUNT_THB: Number(r.TOTAL_AMOUNT_THB || 0),
                BUDGET_REQ_FORM_NO: r.BUDGET_REQ_FORM_NO ?? null,
                matchReason:
                    Number(r.QUOTATION_ID) === Number(pr.QUOTATION_ID)
                        ? 'SAME_QUOTATION'
                        : 'SAME_COST_CENTER_VENDOR',
            })),
        };
    }

    private async buildDetailResponse(
        pr: PurchaseRequisition,
        actorEmpno?: string,
    ): Promise<PrDetailResponse> {
        const todayIso = this.getTodayIso();
        const isQuotationExpired = todayIso > pr.QUOTATION_VALID_TO;
        const formKey = this.extractFormKey(pr);

        let flowTree: any[] = [];
        let canApprove = false;
        let formUrl: string | null = null;

        if (formKey) {
            const [tree, formMaster] = await Promise.all([
                this.flowService.getFlowTree(formKey).catch(() => []),
                this.prRepo.findFormMasterByVaname(PUR_PR_VANAME),
            ]);
            flowTree = Array.isArray(tree) ? tree : [];
            formUrl = this.buildFormUrl(formMaster?.VFORMPAGE, formKey);

            if (
                actorEmpno &&
                pr.STATUS === PurchaseRequisitionStatus.PENDING_APPROVAL
            ) {
                const readySteps = await this.flowService
                    .getEmpFlowStepReady({
                        ...formKey,
                        EMPNO: actorEmpno,
                    })
                    .catch(() => []);
                canApprove = Array.isArray(readySteps) && readySteps.length > 0;
            }
        }

        const isOwner =
            !actorEmpno ||
            actorEmpno === pr.REQUESTER_EMPNO ||
            actorEmpno === pr.INPUTER_EMPNO;

        const permissions: PrPermissions = {
            canEdit:
                isOwner &&
                (pr.STATUS === PurchaseRequisitionStatus.DRAFT ||
                    pr.STATUS === PurchaseRequisitionStatus.RETURNED),
            canSubmit:
                isOwner && pr.STATUS === PurchaseRequisitionStatus.DRAFT,
            canResubmit:
                isOwner && pr.STATUS === PurchaseRequisitionStatus.RETURNED,
            canCancel:
                isOwner &&
                (pr.STATUS === PurchaseRequisitionStatus.DRAFT ||
                    pr.STATUS === PurchaseRequisitionStatus.RETURNED),
            canRecreate:
                isOwner && pr.STATUS === PurchaseRequisitionStatus.REJECTED,
            canApprove,
        };

        const splitPrWarning = await this.detectSplitPrWarning(pr);

        return {
            pr,
            isQuotationExpired,
            formUrl,
            flowTree,
            permissions,
            splitPrWarning,
        };
    }

    async findOne(id: number, actorEmpno?: string): Promise<PrDetailResponse> {
        const pr = await this.prRepo.findById(id);
        if (!pr) {
            throw new NotFoundException(`Purchase requisition #${id} not found`);
        }
        return this.buildDetailResponse(pr, actorEmpno);
    }

    async findByForm(query: ByFormQueryDto): Promise<PrDetailResponse> {
        const pr = await this.prRepo.findByFormKey({
            NFRMNO: Number(query.nfrmno),
            VORGNO: query.vorgno,
            CYEAR: query.cyear,
            CYEAR2: query.cyear2,
            NRUNNO: Number(query.nrunno),
        });
        if (!pr) {
            throw new NotFoundException(
                `Purchase requisition not found for form ${query.nfrmno}-${query.vorgno}-${query.cyear}-${query.cyear2}-${query.nrunno}`,
            );
        }
        return this.buildDetailResponse(pr, query.empno);
    }

    async previewApproval(dto: PreviewApprovalDto): Promise<{
        ytdChecks: YtdControlCheckResult[];
        isOverBudgetWarn: boolean;
        approvalFlow: ResolvedThreeGroupFlow;
    }> {
        const txDate = dto.TX_DATE || this.getTodayIso();
        const ytdChecks: YtdControlCheckResult[] = [];
        let isOverBudgetWarn = false;

        // Aggregate requested THB per budget line for YTD preview
        const perLine = new Map<number, number>();
        for (const item of dto.items) {
            perLine.set(
                item.BUDGET_LINE_ID,
                this.roundMoney(
                    (perLine.get(item.BUDGET_LINE_ID) ?? 0) +
                        Number(item.LINE_TOTAL_THB),
                ),
            );
        }

        for (const [budgetLineId, amountThb] of perLine.entries()) {
            const check = await this.budgetControlService.checkYtd({
                BUDGET_LINE_ID: budgetLineId,
                TX_DATE: txDate,
                AMOUNT_THB: amountThb,
                CONSUMER_COST_CENTER_ID: dto.COST_CENTER_ID,
            } as any);
            ytdChecks.push(check);
            if (check.isOverBudget) {
                isOverBudgetWarn = true;
            }
        }

        const approvalFlow = await this.approvalResolver.resolveDynamicGroups({
            costCenterId: dto.COST_CENTER_ID,
            items: dto.items.map((i) => ({
                budgetLineId: i.BUDGET_LINE_ID,
                lineTotalThb: i.LINE_TOTAL_THB,
            })),
        });

        return { ytdChecks, isOverBudgetWarn, approvalFlow };
    }

    async create(dto: CreatePurchaseRequisitionDto): Promise<PurchaseRequisition> {
        const quotation = await this.prRepo.findQuotationWithItems(
            dto.QUOTATION_ID,
        );
        if (!quotation) {
            throw new NotFoundException(
                `Quotation #${dto.QUOTATION_ID} not found`,
            );
        }

        const prDate = dto.PR_DATE || this.getTodayIso();
        this.assertQuotationValid(quotation, prDate);

        const exchangeRate = Number(dto.EXCHANGE_RATE ?? 1);
        const {
            currencyCode,
            subtotalAmount,
            totalAmountThb,
            normalizedItems,
        } = await this.buildValidatedItems({
            quotation,
            items: dto.items,
            exchangeRate,
            prDateIso: prDate,
            headerRequiredDate: dto.REQUIRED_DATE,
        });

        const prNo = await this.prRepo.generateNextPrNo(prDate);
        const header = await this.prRepo.saveHeader({
            PR_NO: prNo,
            QUOTATION_ID: quotation.ID,
            QUOTATION_NO: quotation.QUOTATION_NO,
            QUOTATION_VALID_TO: quotation.VALID_TO,
            VENDOR_CODE: quotation.VENDOR_CODE,
            VENDOR_NAME: quotation.VENDOR_NAME,
            REQUESTER_EMPNO: dto.REQUESTER_EMPNO.trim(),
            INPUTER_EMPNO: (dto.INPUTER_EMPNO || dto.REQUESTER_EMPNO).trim(),
            DIV_ID: dto.DIV_ID?.trim() || null,
            DEPT_ID: dto.DEPT_ID?.trim() || null,
            COST_CENTER_ID: dto.COST_CENTER_ID.trim(),
            WAREHOUSE_ID: dto.WAREHOUSE_ID ?? null,
            PR_DATE: prDate,
            REQUIRED_DATE: dto.REQUIRED_DATE,
            CURRENCY_CODE: currencyCode,
            EXCHANGE_RATE: exchangeRate,
            SUBTOTAL_AMOUNT: subtotalAmount,
            TOTAL_AMOUNT_THB: totalAmountThb,
            IS_OVER_BUDGET_WARN: false,
            STATUS: PurchaseRequisitionStatus.DRAFT,
            BUDGET_REQ_FORM_NO: dto.BUDGET_REQ_FORM_NO?.trim() || null,
            PURPOSE: dto.PURPOSE.trim(),
            REMARKS: dto.REMARKS ?? null,
            VERSION: 1,
        });

        await this.prRepo.replaceItems(header.ID, normalizedItems);
        return (await this.prRepo.findById(header.ID)) ?? header;
    }

    async update(
        id: number,
        dto: UpdatePurchaseRequisitionDto,
    ): Promise<PurchaseRequisition> {
        const existing = await this.prRepo.findById(id);
        if (!existing) {
            throw new NotFoundException(`Purchase requisition #${id} not found`);
        }

        if (
            existing.STATUS !== PurchaseRequisitionStatus.DRAFT &&
            existing.STATUS !== PurchaseRequisitionStatus.RETURNED
        ) {
            throw new BadRequestException(
                `PR '${existing.PR_NO}' cannot be edited in status ${existing.STATUS}`,
            );
        }

        if (
            dto.VERSION !== undefined &&
            Number(dto.VERSION) !== Number(existing.VERSION)
        ) {
            throw new ConflictException(
                `PR '${existing.PR_NO}' has been modified by another session (expected version ${existing.VERSION}, received ${dto.VERSION}). Please reload.`,
            );
        }

        if (
            dto.ACTOR_EMPNO &&
            dto.ACTOR_EMPNO !== existing.REQUESTER_EMPNO &&
            dto.ACTOR_EMPNO !== existing.INPUTER_EMPNO
        ) {
            throw new ForbiddenException(
                `Only requester (${existing.REQUESTER_EMPNO}) or inputer (${existing.INPUTER_EMPNO}) can edit this PR`,
            );
        }

        const exchangeRate = Number(
            dto.EXCHANGE_RATE ?? existing.EXCHANGE_RATE ?? 1,
        );
        const requiredDate = dto.REQUIRED_DATE ?? existing.REQUIRED_DATE;
        const costCenterId = (
            dto.COST_CENTER_ID ?? existing.COST_CENTER_ID
        ).trim();
        const purpose = (dto.PURPOSE ?? existing.PURPOSE).trim();

        let currencyCode = existing.CURRENCY_CODE;
        let subtotalAmount = Number(existing.SUBTOTAL_AMOUNT);
        let totalAmountThb = Number(existing.TOTAL_AMOUNT_THB);
        let nextItems: Partial<PurchaseRequisitionItem>[] | null = null;

        if (dto.items) {
            const quotation = await this.prRepo.findQuotationWithItems(
                existing.QUOTATION_ID,
            );
            if (!quotation) {
                throw new NotFoundException(
                    `Quotation #${existing.QUOTATION_ID} not found`,
                );
            }
            const validated = await this.buildValidatedItems({
                quotation,
                items: dto.items,
                exchangeRate,
                prDateIso: existing.PR_DATE,
                headerRequiredDate: requiredDate,
            });
            currencyCode = validated.currencyCode;
            subtotalAmount = validated.subtotalAmount;
            totalAmountThb = validated.totalAmountThb;
            nextItems = validated.normalizedItems;
        }

        const diff =
            existing.STATUS === PurchaseRequisitionStatus.RETURNED
                ? this.computeDiffSummary(existing, {
                      COST_CENTER_ID: costCenterId,
                      REQUIRED_DATE: requiredDate,
                      PURPOSE: purpose,
                      TOTAL_AMOUNT_THB: totalAmountThb,
                      items: nextItems ?? existing.items ?? [],
                  })
                : null;

        await this.prRepo.saveHeader({
            ID: existing.ID,
            DIV_ID:
                dto.DIV_ID !== undefined
                    ? dto.DIV_ID?.trim() || null
                    : existing.DIV_ID,
            DEPT_ID:
                dto.DEPT_ID !== undefined
                    ? dto.DEPT_ID?.trim() || null
                    : existing.DEPT_ID,
            COST_CENTER_ID: costCenterId,
            WAREHOUSE_ID:
                dto.WAREHOUSE_ID !== undefined
                    ? dto.WAREHOUSE_ID
                    : existing.WAREHOUSE_ID,
            REQUIRED_DATE: requiredDate,
            CURRENCY_CODE: currencyCode,
            EXCHANGE_RATE: exchangeRate,
            SUBTOTAL_AMOUNT: subtotalAmount,
            TOTAL_AMOUNT_THB: totalAmountThb,
            BUDGET_REQ_FORM_NO:
                dto.BUDGET_REQ_FORM_NO !== undefined
                    ? dto.BUDGET_REQ_FORM_NO?.trim() || null
                    : existing.BUDGET_REQ_FORM_NO ?? null,
            PURPOSE: purpose,
            REMARKS:
                dto.REMARKS !== undefined ? dto.REMARKS : existing.REMARKS,
            VERSION: existing.VERSION + 1,
        });

        if (nextItems) {
            await this.prRepo.replaceItems(existing.ID, nextItems);
        }

        if (
            existing.STATUS === PurchaseRequisitionStatus.RETURNED &&
            diff &&
            Object.keys(diff).length > 0
        ) {
            const latestRev = Math.max(
                1,
                ...(existing.logs ?? []).map((l) => Number(l.REVISION_NO || 1)),
            );
            await this.prRepo.addLog({
                PR_ID: existing.ID,
                EVENT_TYPE: PrLogEventType.EDITED_ON_RETURN,
                ACTOR_EMPNO: dto.ACTOR_EMPNO || existing.REQUESTER_EMPNO,
                SOURCE_APP: dto.SOURCE_APP ?? PrLogSourceApp.PROCUREMENT,
                REVISION_NO: latestRev,
                DIFF_SUMMARY_JSON: JSON.stringify(diff),
            });
        }

        return (await this.prRepo.findById(existing.ID))!;
    }

    async submit(
        id: number,
        dto: SubmitPrDto,
        ip: string,
    ): Promise<PrDetailResponse> {
        const pr = await this.prRepo.findById(id);
        if (!pr) {
            throw new NotFoundException(`Purchase requisition #${id} not found`);
        }
        if (pr.STATUS !== PurchaseRequisitionStatus.DRAFT) {
            throw new BadRequestException(
                `Only DRAFT PR can be submitted (current: ${pr.STATUS})`,
            );
        }
        if (!pr.items || pr.items.length === 0) {
            throw new BadRequestException(
                'PR must contain at least one line item before submitting',
            );
        }
        this.assertBudgetReqFormIfRequired(
            pr.TOTAL_AMOUNT_THB,
            pr.BUDGET_REQ_FORM_NO,
        );

        const todayIso = this.getTodayIso();
        const quotation = await this.prRepo.findQuotationWithItems(
            pr.QUOTATION_ID,
        );
        if (!quotation) {
            throw new NotFoundException(
                `Quotation #${pr.QUOTATION_ID} not found`,
            );
        }
        this.assertQuotationValid(quotation, todayIso);

        // 1. Line-level Budget Commitment (with REF_LINE_NO)
        let isOverBudgetWarn = false;
        const sysActor = this.toSystemBudgetActor(dto.ACTOR_EMPNO, pr.DEPT_ID);
        for (const item of pr.items) {
            const commitRes = await this.budgetTxService.commit(
                {
                    BUDGET_LINE_ID: item.BUDGET_LINE_ID,
                    REF_DOC_TYPE: BudgetRefDocType.PR,
                    REF_DOC_NO: pr.PR_NO,
                    REF_LINE_NO: item.LINE_NO,
                    ORIG_CURRENCY: item.CURRENCY_CODE,
                    ORIG_AMOUNT: Number(item.LINE_TOTAL),
                    EXCHANGE_RATE: Number(pr.EXCHANGE_RATE || 1),
                    AMOUNT_THB: Number(item.LINE_TOTAL_THB),
                    CONSUMER_DIV_ID: pr.DIV_ID,
                    CONSUMER_DEPT_ID: pr.DEPT_ID,
                    CONSUMER_COST_CENTER_ID: pr.COST_CENTER_ID,
                    TX_DATE: pr.PR_DATE,
                    CREATED_BY: dto.ACTOR_EMPNO,
                },
                sysActor,
            );
            if (commitRes.ytdControl?.isOverBudget) {
                isOverBudgetWarn = true;
            }
        }

        // 2. Create Webform FORM + Group 1 (REQ_GRP) FLOW
        const formMaster = await this.prRepo.findFormMasterByVaname(
            PUR_PR_VANAME,
        );
        if (!formMaster) {
            throw new NotFoundException(
                `Form master '${PUR_PR_VANAME}' not found in WEBFORM.FORMMST`,
            );
        }

        const createRes: any = await this.formCreateService.create(
            {
                NFRMNO: formMaster.NNO,
                VORGNO: formMaster.VORGNO,
                CYEAR: formMaster.CYEAR,
                REQBY: pr.REQUESTER_EMPNO,
                INPUTBY: pr.INPUTER_EMPNO,
                REMARK: dto.REMARK || pr.PURPOSE,
                DRAFT: '1',
            },
            ip,
        );

        if (!createRes?.status) {
            throw new BadRequestException(
                createRes?.message?.message ||
                    'Failed to create Webform approval flow for PR',
            );
        }

        const formKey: WebformKey = {
            NFRMNO: formMaster.NNO,
            VORGNO: formMaster.VORGNO,
            CYEAR: formMaster.CYEAR,
            CYEAR2: String(
                createRes.data?.CYEAR2 ?? new Date().getFullYear(),
            ),
            NRUNNO: Number(
                createRes.data?.NRUNNO ?? createRes.message?.runno,
            ),
        };

        // 3. Resolve & append Group 2 (BUDGET_GRP) and Group 3 (PUR_GRP)
        const resolvedGroups =
            await this.approvalResolver.resolveDynamicGroups({
                costCenterId: pr.COST_CENTER_ID,
                items: pr.items.map((i) => ({
                    budgetLineId: i.BUDGET_LINE_ID,
                    lineTotalThb: Number(i.LINE_TOTAL_THB),
                })),
            });

        const formUrl =
            formMaster.VFORMPAGE ||
            'http://localhost/form/purform/PUR-PR/form/main';
        await this.approvalResolver.appendDynamicStepsToFlow(
            formKey,
            resolvedGroups,
            formUrl,
        );

        const formNo = await this.formService
            .getFormno(formKey)
            .catch(
                () =>
                    `${PUR_PR_VANAME}-${formKey.CYEAR}-${String(formKey.NRUNNO).padStart(4, '0')}`,
            );

        // 4. Link 5-part key & update PR status
        await this.prRepo.saveHeader({
            ID: pr.ID,
            IS_OVER_BUDGET_WARN: isOverBudgetWarn,
            STATUS: PurchaseRequisitionStatus.PENDING_APPROVAL,
            CURRENT_APPROVAL_GROUP: PrApprovalGroup.REQ_GRP,
            FORM_NFRMNO: formKey.NFRMNO,
            FORM_VORGNO: formKey.VORGNO,
            FORM_CYEAR: formKey.CYEAR,
            FORM_CYEAR2: formKey.CYEAR2,
            FORM_NRUNNO: formKey.NRUNNO,
            FORM_NO: String(formNo),
            VERSION: pr.VERSION + 1,
        });

        await this.syncBudgetReqFormLink(
            String(formNo),
            pr.BUDGET_REQ_FORM_NO,
        );

        await this.prRepo.addLog({
            PR_ID: pr.ID,
            EVENT_TYPE: PrLogEventType.SUBMITTED,
            ACTOR_EMPNO: dto.ACTOR_EMPNO,
            SOURCE_APP: dto.SOURCE_APP ?? PrLogSourceApp.PROCUREMENT,
            REVISION_NO: 1,
            REMARK: dto.REMARK || null,
        });

        return this.findOne(pr.ID, dto.ACTOR_EMPNO);
    }

    async resubmit(
        id: number,
        dto: ResubmitPrDto,
        ip: string,
    ): Promise<PrDetailResponse> {
        const pr = await this.prRepo.findById(id);
        if (!pr) {
            throw new NotFoundException(`Purchase requisition #${id} not found`);
        }
        if (pr.STATUS !== PurchaseRequisitionStatus.RETURNED) {
            throw new BadRequestException(
                `Only RETURNED PR can be resubmitted (current: ${pr.STATUS})`,
            );
        }
        this.assertBudgetReqFormIfRequired(
            pr.TOTAL_AMOUNT_THB,
            pr.BUDGET_REQ_FORM_NO,
        );
        if (
            dto.VERSION !== undefined &&
            Number(dto.VERSION) !== Number(pr.VERSION)
        ) {
            throw new ConflictException(
                `PR '${pr.PR_NO}' was modified by another session (expected version ${pr.VERSION}, received ${dto.VERSION})`,
            );
        }

        const formKey = this.extractFormKey(pr);
        if (!formKey) {
            throw new BadRequestException(
                `PR '${pr.PR_NO}' is missing Webform key`,
            );
        }

        const todayIso = this.getTodayIso();
        const quotation = await this.prRepo.findQuotationWithItems(
            pr.QUOTATION_ID,
        );
        if (!quotation) {
            throw new NotFoundException(
                `Quotation #${pr.QUOTATION_ID} not found`,
            );
        }
        this.assertQuotationValid(quotation, todayIso);

        // 1. Release previous commitments & re-commit latest line items
        const sysActor = this.toSystemBudgetActor(dto.ACTOR_EMPNO, pr.DEPT_ID);
        for (const item of pr.items ?? []) {
            try {
                await this.budgetTxService.release(
                    {
                        BUDGET_LINE_ID: item.BUDGET_LINE_ID,
                        REF_DOC_TYPE: BudgetRefDocType.PR,
                        REF_DOC_NO: pr.PR_NO,
                        REF_LINE_NO: item.LINE_NO,
                        RELEASE_FULL: true,
                        CONSUMER_DIV_ID: pr.DIV_ID,
                        CONSUMER_DEPT_ID: pr.DEPT_ID,
                        CONSUMER_COST_CENTER_ID: pr.COST_CENTER_ID,
                        TX_DATE: todayIso,
                        CREATED_BY: dto.ACTOR_EMPNO,
                    },
                    sysActor,
                );
            } catch {
                // Safe to ignore if line had no prior commitment
            }
        }

        let isOverBudgetWarn = false;
        for (const item of pr.items ?? []) {
            const commitRes = await this.budgetTxService.commit(
                {
                    BUDGET_LINE_ID: item.BUDGET_LINE_ID,
                    REF_DOC_TYPE: BudgetRefDocType.PR,
                    REF_DOC_NO: pr.PR_NO,
                    REF_LINE_NO: item.LINE_NO,
                    ORIG_CURRENCY: item.CURRENCY_CODE,
                    ORIG_AMOUNT: Number(item.LINE_TOTAL),
                    EXCHANGE_RATE: Number(pr.EXCHANGE_RATE || 1),
                    AMOUNT_THB: Number(item.LINE_TOTAL_THB),
                    CONSUMER_DIV_ID: pr.DIV_ID,
                    CONSUMER_DEPT_ID: pr.DEPT_ID,
                    CONSUMER_COST_CENTER_ID: pr.COST_CENTER_ID,
                    TX_DATE: pr.PR_DATE,
                    CREATED_BY: dto.ACTOR_EMPNO,
                },
                sysActor,
            );
            if (commitRes.ytdControl?.isOverBudget) {
                isOverBudgetWarn = true;
            }
        }

        // 2. Re-sync Group 2 (BUDGET_GRP) and Group 3 (PUR_GRP) in WEBFORM.FLOW
        const formMaster = await this.prRepo.findFormMasterByVaname(
            PUR_PR_VANAME,
        );
        const formUrl =
            formMaster?.VFORMPAGE ||
            'http://localhost/form/purform/PUR-PR/form/main';
        const resolvedGroups =
            await this.approvalResolver.resolveDynamicGroups({
                costCenterId: pr.COST_CENTER_ID,
                items: (pr.items ?? []).map((i) => ({
                    budgetLineId: i.BUDGET_LINE_ID,
                    lineTotalThb: Number(i.LINE_TOTAL_THB),
                })),
            });

        await this.approvalResolver.resyncDynamicStepsOnFlow(
            formKey,
            resolvedGroups,
            formUrl,
        );

        // 3. Advance flow from Step 01 (Requester) to Group 1
        await this.doactionFlowService.doAction(
            {
                ...formKey,
                ACTION: 'approve',
                EMPNO: dto.ACTOR_EMPNO,
                REMARK: dto.REMARK || 'Resubmitted after revision',
            } as any,
            ip,
        );

        const nextRev =
            Math.max(
                1,
                ...(pr.logs ?? []).map((l) => Number(l.REVISION_NO || 1)),
            ) + 1;

        await this.prRepo.saveHeader({
            ID: pr.ID,
            IS_OVER_BUDGET_WARN: isOverBudgetWarn,
            STATUS: PurchaseRequisitionStatus.PENDING_APPROVAL,
            CURRENT_APPROVAL_GROUP: PrApprovalGroup.REQ_GRP,
            VERSION: pr.VERSION + 1,
        });

        await this.syncBudgetReqFormLink(pr.FORM_NO, pr.BUDGET_REQ_FORM_NO);

        await this.prRepo.addLog({
            PR_ID: pr.ID,
            EVENT_TYPE: PrLogEventType.RESUBMITTED,
            ACTOR_EMPNO: dto.ACTOR_EMPNO,
            SOURCE_APP: dto.SOURCE_APP ?? PrLogSourceApp.PROCUREMENT,
            REVISION_NO: nextRev,
            REMARK: dto.REMARK || null,
        });

        return this.findOne(pr.ID, dto.ACTOR_EMPNO);
    }

    async cancel(id: number, dto: CancelPrDto): Promise<PurchaseRequisition> {
        const pr = await this.prRepo.findById(id);
        if (!pr) {
            throw new NotFoundException(`Purchase requisition #${id} not found`);
        }
        if (
            pr.STATUS !== PurchaseRequisitionStatus.DRAFT &&
            pr.STATUS !== PurchaseRequisitionStatus.RETURNED
        ) {
            throw new BadRequestException(
                `Only DRAFT or RETURNED PR can be cancelled (current: ${pr.STATUS})`,
            );
        }

        // Release budget commitments if PR was previously submitted (RETURNED)
        if (pr.STATUS === PurchaseRequisitionStatus.RETURNED) {
            const todayIso = this.getTodayIso();
            const sysActor = this.toSystemBudgetActor(
                dto.ACTOR_EMPNO,
                pr.DEPT_ID,
            );
            for (const item of pr.items ?? []) {
                try {
                    await this.budgetTxService.release(
                        {
                            BUDGET_LINE_ID: item.BUDGET_LINE_ID,
                            REF_DOC_TYPE: BudgetRefDocType.PR,
                            REF_DOC_NO: pr.PR_NO,
                            REF_LINE_NO: item.LINE_NO,
                            RELEASE_FULL: true,
                            CONSUMER_DIV_ID: pr.DIV_ID,
                            CONSUMER_DEPT_ID: pr.DEPT_ID,
                            CONSUMER_COST_CENTER_ID: pr.COST_CENTER_ID,
                            TX_DATE: todayIso,
                            CREATED_BY: dto.ACTOR_EMPNO,
                        },
                        sysActor,
                    );
                } catch (err) {
                    this.logger.warn(
                        `Cancel PR ${pr.PR_NO}: skipped releasing line ${item.LINE_NO}`,
                    );
                }
            }

            const formKey = this.extractFormKey(pr);
            if (formKey) {
                await this.formService.updateForm({
                    condition: formKey,
                    CST: '3',
                });
            }
        }

        await this.prRepo.saveHeader({
            ID: pr.ID,
            STATUS: PurchaseRequisitionStatus.CANCELLED,
            CURRENT_APPROVAL_GROUP: null,
            VERSION: pr.VERSION + 1,
        });

        const latestRev = Math.max(
            1,
            ...(pr.logs ?? []).map((l) => Number(l.REVISION_NO || 1)),
        );
        await this.prRepo.addLog({
            PR_ID: pr.ID,
            EVENT_TYPE: PrLogEventType.CANCELLED,
            ACTOR_EMPNO: dto.ACTOR_EMPNO,
            SOURCE_APP: dto.SOURCE_APP ?? PrLogSourceApp.PROCUREMENT,
            REVISION_NO: latestRev,
            REMARK: dto.REMARK || null,
        });

        return (await this.prRepo.findById(pr.ID))!;
    }

    async recreate(
        id: number,
        dto: RecreatePrDto,
    ): Promise<PurchaseRequisition> {
        const original = await this.prRepo.findById(id);
        if (!original) {
            throw new NotFoundException(`Purchase requisition #${id} not found`);
        }
        if (original.STATUS !== PurchaseRequisitionStatus.REJECTED) {
            throw new BadRequestException(
                `Only REJECTED PR can be recreated (current: ${original.STATUS})`,
            );
        }

        const cloned = await this.create({
            QUOTATION_ID: original.QUOTATION_ID,
            REQUESTER_EMPNO: original.REQUESTER_EMPNO,
            INPUTER_EMPNO: dto.ACTOR_EMPNO,
            DIV_ID: original.DIV_ID,
            DEPT_ID: original.DEPT_ID,
            COST_CENTER_ID: original.COST_CENTER_ID,
            WAREHOUSE_ID: original.WAREHOUSE_ID,
            PR_DATE: this.getTodayIso(),
            REQUIRED_DATE: dto.REQUIRED_DATE || original.REQUIRED_DATE,
            EXCHANGE_RATE: Number(original.EXCHANGE_RATE || 1),
            BUDGET_REQ_FORM_NO: original.BUDGET_REQ_FORM_NO ?? null,
            PURPOSE: original.PURPOSE,
            REMARKS: original.REMARKS,
            items: (original.items ?? []).map((item) => ({
                QUOTATION_ITEM_ID: item.QUOTATION_ITEM_ID,
                VENDOR_CODE: item.VENDOR_CODE ?? null,
                VENDOR_NAME: item.VENDOR_NAME ?? null,
                QUANTITY: Number(item.QUANTITY),
                BUDGET_LINE_ID: item.BUDGET_LINE_ID,
                REQUIRED_DATE: item.REQUIRED_DATE,
                REMARKS: item.REMARKS,
            })),
        });

        await this.prRepo.saveHeader({
            ID: cloned.ID,
            PARENT_PR_ID: original.ID,
        });

        return (await this.prRepo.findById(cloned.ID))!;
    }
}
