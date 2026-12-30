import { Injectable, Logger, Optional } from '@nestjs/common';
import { BudgetRefDocType } from 'src/common/Entities/pursys/table/BUDGET_TRANSACTIONS.entity';
import {
    PrApprovalGroup,
    PurchaseRequisition,
    PurchaseRequisitionStatus,
} from 'src/common/Entities/pursys/table/PURCHASE_REQUISITIONS.entity';
import {
    PrLogEventType,
    PrLogSourceApp,
} from 'src/common/Entities/pursys/table/PURCHASE_REQUISITION_LOGS.entity';
import { BudgetRole } from 'src/pursys/budget/common/budget-rbac';
import { BudgetTransactionsService } from 'src/pursys/budget/transactions/budget-transactions.service';
import { OrdersService } from 'src/pursys/orders/orders.service';
import {
    PurchaseRequisitionsRepository,
    WebformKey,
} from './purchase-requisitions.repository';

export interface PrFlowActionHookPayload {
    form: WebformKey;
    action: string;
    actorEmpno: string;
    remark?: string;
}

@Injectable()
export class PurPrFlowHookService {
    private readonly logger = new Logger(PurPrFlowHookService.name);

    constructor(
        private readonly prRepo: PurchaseRequisitionsRepository,
        private readonly budgetTxService: BudgetTransactionsService,
        @Optional()
        private readonly ordersService?: OrdersService,
    ) {}

    private resolveGroupFromExtData(
        extData?: string | null,
    ): PrApprovalGroup | null {
        const val = String(extData ?? '').trim().toUpperCase();
        if (val === PrApprovalGroup.REQ_START) return PrApprovalGroup.REQ_START;
        if (val === PrApprovalGroup.REQ_GRP) return PrApprovalGroup.REQ_GRP;
        if (val === PrApprovalGroup.BUDGET_GRP)
            return PrApprovalGroup.BUDGET_GRP;
        if (val === PrApprovalGroup.PUR_GRP) return PrApprovalGroup.PUR_GRP;
        return null;
    }

    /**
     * Called inside DoactionFlowService.doAction() within the same @UseTransaction('mitsuConnection').
     * Keeps PURCHASE_REQUISITIONS and BUDGET_TRANSACTIONS atomically synchronized with WEBFORM.FORM/FLOW.
     */
    async onFlowAction(payload: PrFlowActionHookPayload): Promise<void> {
        const pr = await this.prRepo.findByFormKey(payload.form);
        if (!pr) {
            return; // Not a PUR-PR form
        }

        const formRow = await this.prRepo.findFormRow(payload.form);
        if (!formRow) {
            return;
        }

        const flowRows = await this.prRepo.findFlowRows(payload.form);
        const latestRev = Math.max(
            1,
            ...(pr.logs ?? []).map((l) => Number(l.REVISION_NO || 1)),
        );
        const actionLower = String(payload.action || '').toLowerCase();
        const isStep02Approved = flowRows.some(
            (f) =>
                String(f.CEXTDATA ?? '').trim() === '02' &&
                String(f.CSTEPST ?? '').trim() === '5',
        );

        let autoCreatedPos: Array<{
            ordId: number;
            poNo: string;
            vendorCode: string;
            totalAmount: number;
            status: number;
        }> = [];

        // Auto-create PO(s) split by vendor when CEXTDATA = '02' approves
        if (actionLower === 'approve' && isStep02Approved) {
            autoCreatedPos = await this.autoCreatePosByVendor(
                pr,
                payload.actorEmpno,
                latestRev,
            );
        }

        if (formRow.CST === '2') {
            // Final approval complete across all 3 groups
            const nextStatus =
                autoCreatedPos.length > 0
                    ? PurchaseRequisitionStatus.CONVERTED_TO_PO
                    : PurchaseRequisitionStatus.APPROVED;
            await this.prRepo.saveHeader({
                ID: pr.ID,
                STATUS: nextStatus,
                CURRENT_APPROVAL_GROUP: null,
                ASSIGNED_BUYER_EMPNO:
                    pr.ASSIGNED_BUYER_EMPNO || payload.actorEmpno,
                APPROVED_BY: payload.actorEmpno,
                APPROVED_AT: new Date(),
                VERSION: pr.VERSION + 1,
            });
            await this.prRepo.addLog({
                PR_ID: pr.ID,
                EVENT_TYPE: PrLogEventType.APPROVED,
                ACTOR_EMPNO: payload.actorEmpno,
                SOURCE_APP: PrLogSourceApp.FORM,
                REVISION_NO: latestRev,
                REMARK: payload.remark || null,
            });
            return;
        }

        if (formRow.CST === '3') {
            // Rejected -> release all line-level budget commitments
            await this.releaseAllPrCommitments(pr, payload.actorEmpno);
            await this.prRepo.saveHeader({
                ID: pr.ID,
                STATUS: PurchaseRequisitionStatus.REJECTED,
                CURRENT_APPROVAL_GROUP: null,
                VERSION: pr.VERSION + 1,
            });
            await this.prRepo.addLog({
                PR_ID: pr.ID,
                EVENT_TYPE: PrLogEventType.REJECTED,
                ACTOR_EMPNO: payload.actorEmpno,
                SOURCE_APP: PrLogSourceApp.FORM,
                REVISION_NO: latestRev,
                REMARK: payload.remark || null,
            });
            return;
        }

        // Still running (CST === '1') -> inspect currently READY step (CSTEPST === '3')
        const readySteps = flowRows.filter((f) => f.CSTEPST === '3');
        const isReturnAction = actionLower.startsWith('return');
        const isReturnedToRequester =
            isReturnAction &&
            readySteps.some(
                (s) =>
                    s.CSTART === '1' ||
                    String(s.CEXTDATA ?? '').toUpperCase() ===
                        PrApprovalGroup.REQ_START,
            );

        if (isReturnedToRequester) {
            await this.prRepo.saveHeader({
                ID: pr.ID,
                STATUS: PurchaseRequisitionStatus.RETURNED,
                CURRENT_APPROVAL_GROUP: PrApprovalGroup.REQ_START,
                VERSION: pr.VERSION + 1,
            });
            await this.prRepo.addLog({
                PR_ID: pr.ID,
                EVENT_TYPE: PrLogEventType.RETURNED,
                ACTOR_EMPNO: payload.actorEmpno,
                SOURCE_APP: PrLogSourceApp.FORM,
                REVISION_NO: latestRev,
                REMARK: payload.remark || null,
            });
            return;
        }

        const nextGroup =
            readySteps
                .map((s) => this.resolveGroupFromExtData(s.CEXTDATA))
                .find((g) => g !== null) ?? pr.CURRENT_APPROVAL_GROUP;

        if (
            pr.STATUS !== PurchaseRequisitionStatus.PENDING_APPROVAL ||
            pr.CURRENT_APPROVAL_GROUP !== nextGroup
        ) {
            await this.prRepo.saveHeader({
                ID: pr.ID,
                STATUS: PurchaseRequisitionStatus.PENDING_APPROVAL,
                CURRENT_APPROVAL_GROUP: nextGroup,
                VERSION: pr.VERSION + 1,
            });
        }
    }

    private async autoCreatePosByVendor(
        pr: PurchaseRequisition,
        actorEmpno: string,
        revisionNo: number,
    ): Promise<
        Array<{
            ordId: number;
            poNo: string;
            vendorCode: string;
            totalAmount: number;
            status: number;
        }>
    > {
        if (!this.ordersService) {
            return [];
        }
        const items = pr.items ?? [];
        if (items.length === 0) {
            return [];
        }
        // Idempotency guard: skip if PO was already created for this PR
        if (
            pr.STATUS === PurchaseRequisitionStatus.CONVERTED_TO_PO ||
            (pr.logs ?? []).some(
                (l) => l.EVENT_TYPE === PrLogEventType.PO_CREATED,
            )
        ) {
            return [];
        }

        // Group PR items by vendorCode (preserving insertion order)
        const groupMap = new Map<
            string,
            {
                vendorCode: string;
                vendorName: string | null;
                currency: string;
                items: Array<{
                    line: number;
                    item: string;
                    itemCode: string;
                    description: string;
                    qty: number;
                    unit: string;
                    price: number;
                    dueDate: string;
                    buyerComment: string | null;
                }>;
            }
        >();

        for (const item of items) {
            const vendorCode = String(
                item.VENDOR_CODE || pr.VENDOR_CODE || '',
            ).trim();
            if (!vendorCode) continue;

            let grp = groupMap.get(vendorCode);
            if (!grp) {
                grp = {
                    vendorCode,
                    vendorName:
                        item.VENDOR_NAME ??
                        (vendorCode === pr.VENDOR_CODE ? pr.VENDOR_NAME : null),
                    currency: item.CURRENCY_CODE || pr.CURRENCY_CODE || 'THB',
                    items: [],
                };
                groupMap.set(vendorCode, grp);
            }

            grp.items.push({
                line: grp.items.length + 1,
                item: item.SKU_SNAPSHOT,
                itemCode: item.SKU_SNAPSHOT,
                description: item.PRODUCT_NAME_SNAPSHOT,
                qty: Number(item.QUANTITY),
                unit: item.UNIT_CODE || 'PCS',
                price: Number(item.UNIT_PRICE),
                dueDate: item.REQUIRED_DATE || pr.REQUIRED_DATE,
                buyerComment: item.REMARKS ?? null,
            });
        }

        const groups = Array.from(groupMap.values());
        if (groups.length === 0) {
            return [];
        }

        const todayIso = new Date().toISOString().slice(0, 10);
        const res = await this.ordersService.createFromPr({
            prNo: pr.PR_NO,
            poDate: todayIso,
            ordType: 2,
            buyerEmpNo: pr.ASSIGNED_BUYER_EMPNO || actorEmpno,
            buyerComment: pr.PURPOSE || null,
            groups,
        });

        const created = res?.data?.orders ?? [];
        if (created.length > 0) {
            if (typeof this.prRepo.markItemsOrderedQtyFull === 'function') {
                await this.prRepo.markItemsOrderedQtyFull(pr.ID);
            }
            const poListText = created
                .map((o) => `${o.poNo} (${o.vendorCode})`)
                .join(', ');
            await this.prRepo.addLog({
                PR_ID: pr.ID,
                EVENT_TYPE: PrLogEventType.PO_CREATED,
                ACTOR_EMPNO: actorEmpno,
                SOURCE_APP: PrLogSourceApp.FORM,
                REVISION_NO: revisionNo,
                DIFF_SUMMARY_JSON: JSON.stringify({ createdPos: created }),
                REMARK: `Auto-created PO(s): ${poListText}`,
            });
            this.logger.log(
                `Auto-created ${created.length} PO(s) for ${pr.PR_NO}: ${poListText}`,
            );
        }

        return created;
    }

    private async releaseAllPrCommitments(
        pr: {
            ID: number;
            PR_NO: string;
            PR_DATE: string;
            DIV_ID: string | null;
            DEPT_ID: string | null;
            COST_CENTER_ID: string;
            items?: Array<{
                LINE_NO: number;
                BUDGET_LINE_ID: number;
            }>;
        },
        actorEmpno: string,
    ): Promise<void> {
        const todayIso = new Date().toISOString().slice(0, 10);
        const systemActor = {
            userId: actorEmpno,
            roles: [BudgetRole.ACCOUNTING],
            isAccounting: true,
            isManagement: false,
            deptId: pr.DEPT_ID,
        };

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
                        CREATED_BY: actorEmpno,
                    },
                    systemActor,
                );
            } catch (err) {
                this.logger.warn(
                    `Skip releasing budget line #${item.BUDGET_LINE_ID} for ${pr.PR_NO} line ${item.LINE_NO}: ${
                        err instanceof Error ? err.message : String(err)
                    }`,
                );
            }
        }
    }
}
