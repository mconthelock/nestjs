import { Injectable, Logger, NotFoundException, Optional } from '@nestjs/common';
import {
    PoReceivingTransaction,
    ReceivingHandoverStatus,
    ReceivingSourceSystem,
} from 'src/common/Entities/pursys/table/PO_RECEIVING_TRANSACTIONS.entity';
import { IthService } from 'src/datacenter/ith/ith.service';
import {
    QcClaimStatus,
    ScmClaimsClientService,
} from '../claims/scm-claims-client.service';
import { OrdersService } from '../orders/orders.service';
import {
    As400IthAdapter,
    PoLineCandidate,
} from './adapters/as400-ith.adapter';
import { WhSystemAdapter } from './adapters/wh-system.adapter';
import { NormalizedReceivingTx } from './interfaces/receiving-source-adapter.interface';
import { PoFulfillmentService } from './po-fulfillment.service';
import {
    ReceivingRepository,
    ReceivingSearchFilter,
} from './receiving.repository';

const STALE_SYNC_THRESHOLD_MS = 2 * 60 * 60 * 1000; // 2 hours

export interface IngestResult {
    receivedCount: number;
    insertedCount: number;
    skippedCount: number;
    updatedCount: number;
    affectedOrders: Array<{
        ordId: number;
        poNo: string;
        status: number;
        isClosed: boolean;
        action: string;
    }>;
}

@Injectable()
export class ReceivingIngestionService {
    private readonly logger = new Logger(ReceivingIngestionService.name);

    private readonly whAdapter: WhSystemAdapter;

    constructor(
        private readonly receivingRepo: ReceivingRepository,
        private readonly ithService: IthService,
        private readonly as400Adapter: As400IthAdapter,
        private readonly ordersService: OrdersService,
        private readonly fulfillmentService: PoFulfillmentService,
        @Optional() whSystemAdapter?: WhSystemAdapter,
        @Optional() private readonly scmClaimsClient?: ScmClaimsClientService,
    ) {
        this.whAdapter = whSystemAdapter ?? new WhSystemAdapter();
    }

    private extractPoLines(order: any): PoLineCandidate[] {
        const items: any[] = Array.isArray(order?.items)
            ? order.items
            : Array.isArray(order?.details)
              ? order.details
              : [];

        return items.map((d) => ({
            orddId: Number(d.id ?? d.ORDD_ID),
            lineNo: Number(d.lineNo ?? d.line ?? d.ORDD_LINE ?? 0),
            itemCode: d.itemCode ?? d.partNo ?? d.ORDD_ITEMCODE ?? d.ORDD_ITEM ?? null,
            description: d.description ?? d.ORDD_DESCRIPTION ?? null,
            orderedQty: Number(d.quantity ?? d.qty ?? d.ORDD_QTY ?? 0),
            dueDate: d.dueDate ?? d.ORDD_DUEDATE ?? null,
            isCancelled: Boolean(
                d.isCancelled ?? Number(d.ORDD_CANCEL ?? 0) === 1,
            ),
        }));
    }

    /**
     * บันทึก NormalizedReceivingTx แบบ Append-Only & Idempotent
     * พร้อม Enrich PR_NO / DEPT_CODE / REQUESTER_EMPNO และ Recalculate PO Fulfillment
     */
    async ingestNormalized(
        txs: NormalizedReceivingTx[],
        actorEmpNo = 'SYSTEM',
    ): Promise<IngestResult> {
        let insertedCount = 0;
        let skippedCount = 0;
        let updatedCount = 0;

        const orderCache = new Map<string, any | null>();
        const prCache = new Map<string, any | null>();
        const allocatedByPo = new Map<string, Map<number, number>>();
        const affectedOrderMap = new Map<
            number,
            { poNo: string; sourceSystem: string; latestDocNo: string | null }
        >();

        const loadOrder = async (poNo: string) => {
            if (orderCache.has(poNo)) return orderCache.get(poNo);
            try {
                const res = await this.ordersService.findOne(poNo);
                const order = res?.data ?? res ?? null;
                orderCache.set(poNo, order);
                return order;
            } catch (err: any) {
                this.logger.warn(
                    `Unable to resolve PO '${poNo}' from SCM: ${err?.message || err}`,
                );
                orderCache.set(poNo, null);
                return null;
            }
        };

        const loadPr = async (prNo: string | null | undefined) => {
            if (!prNo) return null;
            if (prCache.has(prNo)) return prCache.get(prNo);
            const pr = await this.receivingRepo.findPrByNo(prNo);
            prCache.set(prNo, pr);
            return pr;
        };

        const getAllocatedMap = async (poNo: string, ordId: number | null) => {
            if (allocatedByPo.has(poNo)) {
                return allocatedByPo.get(poNo)!;
            }
            const existingTxs = ordId
                ? await this.receivingRepo.findByOrdId(ordId)
                : await this.receivingRepo.findByPoNo(poNo);
            const map = new Map<number, number>();
            for (const row of existingTxs) {
                if (!row.ORDD_ID) continue;
                map.set(
                    row.ORDD_ID,
                    Number(((map.get(row.ORDD_ID) ?? 0) + Number(row.QTY || 0)).toFixed(4)),
                );
            }
            allocatedByPo.set(poNo, map);
            return map;
        };

        for (const tx of txs) {
            const existing = await this.receivingRepo.findBySourceKey(
                tx.sourceSystem,
                tx.sourceTxId,
            );

            if (existing) {
                // 4A.2: รองรับ HANDOVER_UPDATED (ARRIVED_AT_WH -> READY_FOR_ISSUE -> ISSUED_TO_DEPT)
                if (
                    tx.handoverStatus &&
                    this.whAdapter.canTransitionHandover(
                        existing.HANDOVER_STATUS,
                        tx.handoverStatus,
                    )
                ) {
                    existing.HANDOVER_STATUS =
                        this.whAdapter.normalizeHandoverStatus(
                            tx.handoverStatus,
                        );
                    if (tx.warehouseCode) {
                        existing.WAREHOUSE_CODE = tx.warehouseCode;
                    }
                    if (tx.locationCode) {
                        existing.LOCATION_CODE = tx.locationCode;
                    }
                    await this.receivingRepo.saveTransaction(existing);
                    updatedCount++;
                } else {
                    skippedCount++;
                }
                continue;
            }

            if (tx.rawPayload?.eventType === 'HANDOVER_UPDATED') {
                // HANDOVER_UPDATED event for a transaction not yet recorded -> skip safely
                skippedCount++;
                continue;
            }

            const order = await loadOrder(tx.poNo);
            const ordId = order?.id ? Number(order.id) : (tx.ordId ?? null);
            const prNo = order?.refNo ?? order?.ORD_REFNO ?? null;
            const pr = await loadPr(prNo);
            const poLines = order ? this.extractPoLines(order) : [];
            const allocatedMap = await getAllocatedMap(tx.poNo, ordId);

            // จับคู่ PO Line: ใช้ orddId ที่ระบุมาโดยตรง หรือทำ FIFO Allocation
            let slices: Array<{
                sourceTxId: string;
                orddId: number | null;
                poLineNo: number | null;
                itemDesc: string | null;
                qty: number;
            }> = [];

            if (tx.orddId) {
                const matched = poLines.find((l) => l.orddId === tx.orddId);
                slices = [
                    {
                        sourceTxId: tx.sourceTxId,
                        orddId: tx.orddId,
                        poLineNo: tx.poLineNo ?? matched?.lineNo ?? null,
                        itemDesc: tx.itemDesc ?? matched?.description ?? null,
                        qty: tx.qty,
                    },
                ];
                allocatedMap.set(
                    tx.orddId,
                    Number(((allocatedMap.get(tx.orddId) ?? 0) + tx.qty).toFixed(4)),
                );
            } else if (poLines.length > 0) {
                const fifoSlices = this.as400Adapter.allocateLinesFifo(
                    poLines,
                    tx.itemCode,
                    tx.qty,
                    allocatedMap,
                );
                if (fifoSlices.length > 0) {
                    slices = fifoSlices.map((s, idx) => ({
                        sourceTxId:
                            fifoSlices.length === 1
                                ? tx.sourceTxId
                                : `${tx.sourceTxId}#L${s.lineNo}_${idx}`,
                        orddId: s.orddId,
                        poLineNo: s.lineNo,
                        itemDesc: tx.itemDesc ?? s.itemDesc ?? null,
                        qty: s.qty,
                    }));
                }
            }

            if (slices.length === 0) {
                slices = [
                    {
                        sourceTxId: tx.sourceTxId,
                        orddId: null,
                        poLineNo: tx.poLineNo ?? null,
                        itemDesc: tx.itemDesc ?? null,
                        qty: tx.qty,
                    },
                ];
            }

            for (const slice of slices) {
                // ป้องกันซ้ำกรณี Split Line มี suffix
                if (slice.sourceTxId !== tx.sourceTxId) {
                    const dup = await this.receivingRepo.findBySourceKey(
                        tx.sourceSystem,
                        slice.sourceTxId,
                    );
                    if (dup) {
                        skippedCount++;
                        continue;
                    }
                }

                await this.receivingRepo.saveTransaction({
                    SOURCE_SYSTEM: tx.sourceSystem,
                    SOURCE_TX_ID: slice.sourceTxId,
                    ORD_ID: ordId,
                    ORDD_ID: slice.orddId,
                    PO_NO: tx.poNo,
                    PO_LINE_NO: slice.poLineNo,
                    PR_NO: pr?.PR_NO ?? prNo ?? null,
                    DEPT_CODE: pr?.DEPT_ID ?? null,
                    REQUESTER_EMPNO: pr?.REQUESTER_EMPNO ?? null,
                    VENDOR_CODE:
                        order?.vendorCode ?? order?.VENDORCODE ?? null,
                    VENDOR_NAME: order?.vendorName ?? null,
                    ITEM_CODE: tx.itemCode,
                    ITEM_DESC: slice.itemDesc,
                    QTY: slice.qty,
                    UNIT: tx.unit ?? null,
                    WAREHOUSE_CODE: tx.warehouseCode ?? null,
                    LOCATION_CODE: tx.locationCode ?? null,
                    LOT_NO: tx.lotNo ?? null,
                    INVOICE_NO: tx.invoiceNo ?? null,
                    DOC_NO: tx.docNo ?? null,
                    HANDOVER_STATUS:
                        tx.handoverStatus ??
                        ReceivingHandoverStatus.ARRIVED_AT_WH,
                    PO_STATUS:
                        order?.statusCode ?? order?.ORD_STATUS ?? null,
                    RECEIVED_AT: tx.receivedAt,
                    RECORDED_BY: tx.recordedBy ?? actorEmpNo,
                    RAW_PAYLOAD: tx.rawPayload
                        ? JSON.stringify(tx.rawPayload)
                        : null,
                });
                insertedCount++;

                // 4A.3: บันทึก BUDGET_TRANSACTIONS (REF_DOC_TYPE='GR', TX_TYPE='ACTUAL') สำหรับ Indirect PO ที่รับผ่าน WH System
                if (
                    tx.sourceSystem === ReceivingSourceSystem.WH_SYSTEM &&
                    slice.qty > 0 &&
                    typeof this.receivingRepo.recordIndirectPoGrBudgetActual ===
                        'function'
                ) {
                    const matchedOrderLine = (
                        order?.items ||
                        order?.details ||
                        []
                    ).find(
                        (d: any) =>
                            Number(d.id ?? d.ORDD_ID) === Number(slice.orddId),
                    );
                    const unitPrice = Number(
                        tx.rawPayload?.unitPrice ??
                            matchedOrderLine?.unitPrice ??
                            matchedOrderLine?.price ??
                            matchedOrderLine?.ORDD_PRICE ??
                            0,
                    );
                    if (unitPrice > 0) {
                        await this.receivingRepo.recordIndirectPoGrBudgetActual({
                            poNo: tx.poNo,
                            grDocNo: tx.docNo || slice.sourceTxId,
                            refLineNo: slice.poLineNo,
                            amount: Number((slice.qty * unitPrice).toFixed(2)),
                            currency:
                                tx.rawPayload?.currency ||
                                order?.currency ||
                                'THB',
                            actorEmpNo: tx.recordedBy ?? actorEmpNo,
                            txDate: tx.receivedAt,
                        });
                    }
                }
            }

            if (ordId) {
                affectedOrderMap.set(ordId, {
                    poNo: tx.poNo,
                    sourceSystem: tx.sourceSystem,
                    latestDocNo: tx.invoiceNo ?? tx.docNo ?? null,
                });
            }
        }

        const affectedOrders: IngestResult['affectedOrders'] = [];
        for (const [ordId, meta] of affectedOrderMap.entries()) {
            // Auto-close WAITING_REPLACEMENT claims in SCM if replacement qty has now been fully received
            await this.reconcileWaitingReplacementClaims(ordId, actorEmpNo);

            const recalc = await this.fulfillmentService.recalculate(ordId, {
                sourceSystem: meta.sourceSystem,
                latestDocNo: meta.latestDocNo,
                actorEmpNo,
            });
            if (recalc) {
                affectedOrders.push({
                    ordId: recalc.ordId,
                    poNo: recalc.poNo,
                    status: recalc.status,
                    isClosed: recalc.isClosed,
                    action: recalc.action,
                });
            }
        }

        return {
            receivedCount: txs.length,
            insertedCount,
            skippedCount,
            updatedCount,
            affectedOrders,
        };
    }

    /**
     * Auto-reconcile SCM claims in WAITING_REPLACEMENT when WH receives replacement goods.
     * Runs before PoFulfillmentService.recalculate so the PO can auto-close in the same pass.
     */
    private async reconcileWaitingReplacementClaims(
        ordId: number,
        actorEmpNo: string,
    ): Promise<void> {
        if (!this.scmClaimsClient) return;
        try {
            const orderClaims = await this.scmClaimsClient.getOrderClaims(ordId);
            const waitingClaims = orderClaims.filter(
                (c) => c.STATUS === QcClaimStatus.WAITING_REPLACEMENT,
            );
            if (!waitingClaims.length) return;

            const txs = await this.receivingRepo.findByOrdId(ordId);
            const totalReceivedByLine = new Map<number, number>();
            for (const tx of txs) {
                if (!tx.ORDD_ID) continue;
                totalReceivedByLine.set(
                    tx.ORDD_ID,
                    Number(
                        (
                            (totalReceivedByLine.get(tx.ORDD_ID) ?? 0) +
                            Number(tx.QTY || 0)
                        ).toFixed(4),
                    ),
                );
            }

            for (const claim of waitingClaims) {
                const items = (claim.items || []).filter(
                    (i) => i.ORDD_ID !== null,
                );
                if (!items.length) continue;

                const allReplaced = items.every((item) => {
                    const totalReceived =
                        totalReceivedByLine.get(item.ORDD_ID as number) ?? 0;
                    const requiredTotal = Number(
                        (
                            Number(item.RECEIVED_QTY || 0) +
                            Number(item.REJECT_QTY || 0)
                        ).toFixed(4),
                    );
                    return totalReceived >= requiredTotal;
                });

                if (allReplaced) {
                    await this.scmClaimsClient.closeClaim(claim.MAIN_CSID, {
                        resolutionType: 'REPLACEMENT',
                        referenceNo: claim.SCL_NO,
                        remark: 'Replacement quantity received in full (auto-reconciled on WH receiving)',
                        actorEmpNo,
                    });
                }
            }
        } catch (err: any) {
            this.logger.warn(
                `Replacement claim auto-reconcile skipped for ORD_ID=${ordId}: ${err?.message || err}`,
            );
        }
    }

    /**
     * ดึงข้อมูล TTYPE = 'P' จาก AS400 (AMECMFG.ITH) ด้วย Watermark + Lookback 3 วัน
     * ปลอดภัยต่อ AS400 Purge (ไม่มีการลบแถวเก่าใน PURSYS)
     */
    async syncFromAs400(actorEmpNo = 'SYSTEM_AS400_SYNC') {
        const source = ReceivingSourceSystem.AS400_ITH;
        const watermark = await this.receivingRepo.getWatermark(source);
        const lastSeq = watermark?.LAST_CURSOR
            ? Number(watermark.LAST_CURSOR)
            : null;

        try {
            const rows = await this.ithService.findPurchaseReceipts({
                lastSeq: Number.isFinite(lastSeq) ? lastSeq : null,
                lookbackDays: 3,
            });

            const normalized: NormalizedReceivingTx[] = [];
            let maxSeq = Number.isFinite(lastSeq) ? (lastSeq as number) : 0;

            for (const row of rows) {
                const seq = Number(row.TSEQ ?? 0);
                if (seq > maxSeq) maxSeq = seq;
                const tx = this.as400Adapter.normalize(row);
                if (tx) normalized.push(tx);
            }

            const result = await this.ingestNormalized(normalized, actorEmpNo);

            const now = new Date();
            await this.receivingRepo.saveWatermark({
                SOURCE_SYSTEM: source,
                LAST_CURSOR: maxSeq > 0 ? String(maxSeq) : (watermark?.LAST_CURSOR ?? null),
                LAST_SYNCED_AT: now,
                LAST_STATUS: 'SUCCESS',
                LAST_ERROR: null,
                LAST_SYNCED_COUNT: result.insertedCount,
            });

            return {
                sourceSystem: source,
                fetchedRows: rows.length,
                lastCursor: maxSeq > 0 ? String(maxSeq) : watermark?.LAST_CURSOR ?? null,
                syncedAt: now.toISOString(),
                ...result,
            };
        } catch (err: any) {
            const errorMsg = err?.message || String(err);
            await this.receivingRepo.saveWatermark({
                SOURCE_SYSTEM: source,
                LAST_CURSOR: watermark?.LAST_CURSOR ?? null,
                LAST_SYNCED_AT: watermark?.LAST_SYNCED_AT ?? null,
                LAST_STATUS: 'FAILED',
                LAST_ERROR: errorMsg.slice(0, 2000),
                LAST_SYNCED_COUNT: watermark?.LAST_SYNCED_COUNT ?? 0,
            });
            throw err;
        }
    }

    async search(filter: ReceivingSearchFilter) {
        const res = await this.receivingRepo.search(filter);
        if (
            res.data.length > 0 &&
            typeof this.receivingRepo.findOpenClaimsByOrdIds === 'function'
        ) {
            const ordIds = Array.from(
                new Set(
                    res.data
                        .map((tx) => tx.ORD_ID)
                        .filter((id): id is number => Boolean(id)),
                ),
            );
            const openClaims =
                await this.receivingRepo.findOpenClaimsByOrdIds(ordIds);

            const rejectByOrdd = new Map<number, number>();
            const latestClaimByOrd = new Map<number, any>();
            for (const claim of openClaims) {
                if (claim.ORD_ID && !latestClaimByOrd.has(claim.ORD_ID)) {
                    latestClaimByOrd.set(claim.ORD_ID, claim);
                }
                for (const item of claim.items || []) {
                    if (!item.ORDD_ID) continue;
                    const openQty = Math.max(
                        0,
                        Number(item.REJECT_QTY || 0) -
                            Number(item.REPLACEMENT_RECEIVED_QTY || 0) -
                            Number(item.DEBIT_NOTE_QTY || 0),
                    );
                    if (openQty > 0) {
                        rejectByOrdd.set(
                            item.ORDD_ID,
                            Number(
                                ((rejectByOrdd.get(item.ORDD_ID) ?? 0) + openQty).toFixed(4),
                            ),
                        );
                    }
                }
            }

            res.data = res.data.map((tx: any) => {
                const openRejectQty = tx.ORDD_ID
                    ? (rejectByOrdd.get(tx.ORDD_ID) ?? 0)
                    : 0;
                const claim = tx.ORD_ID
                    ? latestClaimByOrd.get(tx.ORD_ID)
                    : null;
                return {
                    ...tx,
                    OPEN_REJECT_QTY: openRejectQty,
                    NET_GOOD_QTY: Number(
                        Math.max(0, Number(tx.QTY || 0) - openRejectQty).toFixed(4),
                    ),
                    OPEN_CLAIM_ID: claim?.ID ?? null,
                    OPEN_CLAIM_SCL_NO: claim?.SCL_NO ?? null,
                    OPEN_CLAIM_STATUS: claim?.STATUS ?? null,
                    OPEN_CLAIM_WF_KEY: claim?.WF_FORM_KEY ?? null,
                };
            });
        }
        return res;
    }

    async getKpis(deptCode?: string) {
        const [kpis, health] = await Promise.all([
            this.receivingRepo.getKpis(deptCode),
            this.getSyncHealth(),
        ]);
        return {
            ...kpis,
            syncHealth: health,
        };
    }

    async getById(id: number) {
        const tx = await this.receivingRepo.findById(id);
        if (!tx) {
            throw new NotFoundException(`Receiving transaction #${id} not found`);
        }
        const history = tx.ORD_ID
            ? await this.receivingRepo.findByOrdId(tx.ORD_ID)
            : await this.receivingRepo.findByPoNo(tx.PO_NO);

        return {
            transaction: tx,
            poHistory: history,
        };
    }

    async getOrderReceivings(idOrPoNo: string) {
        let order: any = null;
        try {
            const res = await this.ordersService.findOne(idOrPoNo);
            order = res?.data ?? res ?? null;
        } catch {
            order = null;
        }

        const ordId = order?.id ? Number(order.id) : Number(idOrPoNo);
        const poNo: string | null = order?.poNo ?? (Number.isNaN(ordId) ? idOrPoNo : null);

        let transactions: PoReceivingTransaction[] = [];
        if (Number.isFinite(ordId) && ordId > 0) {
            transactions = await this.receivingRepo.findByOrdId(ordId);
        }
        if (transactions.length === 0 && poNo) {
            transactions = await this.receivingRepo.findByPoNo(poNo);
        }

        const receivedByLine = new Map<number, number>();
        for (const tx of transactions) {
            if (!tx.ORDD_ID) continue;
            receivedByLine.set(
                tx.ORDD_ID,
                Number(((receivedByLine.get(tx.ORDD_ID) ?? 0) + Number(tx.QTY || 0)).toFixed(4)),
            );
        }

        const claims =
            Number.isFinite(ordId) &&
            ordId > 0 &&
            typeof this.receivingRepo.findClaimsByOrdId === 'function'
                ? await this.receivingRepo.findClaimsByOrdId(ordId)
                : [];

        const openRejectByLine = new Map<number, number>();
        for (const claim of claims) {
            if (
                claim.STATUS === 'ISSUED_TO_VENDOR' ||
                claim.STATUS === 'WAITING_REPLACEMENT' ||
                claim.STATUS === 'WAITING_DEBIT_NOTE'
            ) {
                for (const item of claim.items || []) {
                    if (!item.ORDD_ID) continue;
                    const openQty = Math.max(
                        0,
                        Number(item.REJECT_QTY || 0) -
                            Number(item.REPLACEMENT_RECEIVED_QTY || 0) -
                            Number(item.DEBIT_NOTE_QTY || 0),
                    );
                    if (openQty > 0) {
                        openRejectByLine.set(
                            item.ORDD_ID,
                            Number(
                                ((openRejectByLine.get(item.ORDD_ID) ?? 0) + openQty).toFixed(4),
                            ),
                        );
                    }
                }
            }
        }

        const items: any[] = Array.isArray(order?.items)
            ? order.items
            : Array.isArray(order?.details)
              ? order.details
              : [];

        const lineFulfillment = items.map((d) => {
            const orddId = Number(d.id ?? d.ORDD_ID);
            const orderedQty = Number(d.quantity ?? d.qty ?? d.ORDD_QTY ?? 0);
            const shippedQty = Number(d.shippedQty ?? d.ORDD_SHIPPED_QTY ?? 0);
            const receivedQty = receivedByLine.has(orddId)
                ? receivedByLine.get(orddId)!
                : Number(d.receivedQty ?? d.ORDD_RECEIVED_QTY ?? 0);
            const openRejectQty = openRejectByLine.get(orddId) ?? 0;
            const netGoodQty = Number(
                Math.max(0, receivedQty - openRejectQty).toFixed(4),
            );
            const isCancelled = Boolean(d.isCancelled ?? Number(d.ORDD_CANCEL ?? 0) === 1);
            const remainingQty = isCancelled
                ? 0
                : Number(Math.max(0, orderedQty - netGoodQty).toFixed(4));
            const progressPct =
                orderedQty > 0
                    ? Math.min(100, Math.round((netGoodQty / orderedQty) * 1000) / 10)
                    : 0;

            return {
                orddId,
                lineNo: Number(d.lineNo ?? d.line ?? d.ORDD_LINE ?? 0),
                itemCode: d.itemCode ?? d.partNo ?? d.ORDD_ITEMCODE ?? null,
                description: d.description ?? d.ORDD_DESCRIPTION ?? '',
                unit: d.unit ?? d.ORDD_UNIT ?? 'PCS',
                orderedQty,
                shippedQty,
                receivedQty,
                openRejectQty,
                netGoodQty,
                remainingQty,
                progressPct,
                isCancelled,
            };
        });

        const activeLines = lineFulfillment.filter((l) => !l.isCancelled);
        const totalOrdered = activeLines.reduce((s, l) => s + l.orderedQty, 0);
        const totalReceived = activeLines.reduce((s, l) => s + l.netGoodQty, 0);
        const overallProgressPct =
            totalOrdered > 0
                ? Math.min(100, Math.round((totalReceived / totalOrdered) * 1000) / 10)
                : 0;

        const latestTx = transactions.length > 0 ? transactions[transactions.length - 1] : null;

        return {
            ordId: Number.isFinite(ordId) ? ordId : null,
            poNo,
            overallProgressPct,
            transactionCount: transactions.length,
            openClaimCount: claims.filter(
                (c) =>
                    c.STATUS === 'ISSUED_TO_VENDOR' ||
                    c.STATUS === 'WAITING_REPLACEMENT' ||
                    c.STATUS === 'WAITING_DEBIT_NOTE',
            ).length,
            latestWarehouse: latestTx?.WAREHOUSE_CODE ?? null,
            latestLocation: latestTx?.LOCATION_CODE ?? null,
            latestHandoverStatus: latestTx?.HANDOVER_STATUS ?? null,
            latestReceivedAt: latestTx?.RECEIVED_AT ?? null,
            lines: lineFulfillment,
            transactions,
            claims,
        };
    }

    async getSyncHealth() {
        const watermark = await this.receivingRepo.getWatermark(
            ReceivingSourceSystem.AS400_ITH,
        );
        if (!watermark || !watermark.LAST_SYNCED_AT) {
            return {
                sourceSystem: ReceivingSourceSystem.AS400_ITH,
                status: watermark?.LAST_STATUS ?? 'NEVER_SYNCED',
                isStale: true,
                lastSyncedAt: null,
                lastCursor: watermark?.LAST_CURSOR ?? null,
                lastError: watermark?.LAST_ERROR ?? null,
            };
        }

        const ageMs = Date.now() - new Date(watermark.LAST_SYNCED_AT).getTime();
        const isStale =
            ageMs > STALE_SYNC_THRESHOLD_MS || watermark.LAST_STATUS === 'FAILED';

        return {
            sourceSystem: ReceivingSourceSystem.AS400_ITH,
            status: watermark.LAST_STATUS,
            isStale,
            staleMinutes: Math.floor(ageMs / 60000),
            lastSyncedAt: new Date(watermark.LAST_SYNCED_AT).toISOString(),
            lastCursor: watermark.LAST_CURSOR,
            lastError: watermark.LAST_ERROR,
        };
    }
}
