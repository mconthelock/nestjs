import { Injectable, Logger } from '@nestjs/common';
import { OrdersService } from '../orders/orders.service';
import { ReceivingRepository } from './receiving.repository';

export interface RecalculateFulfillmentOptions {
    sourceSystem?: string;
    latestDocNo?: string | null;
    actorEmpNo?: string | null;
    /** Open QC Claim Reject qty per ORDD_ID (for Phase 2B integration) */
    openRejectByLine?: Map<number, number>;
    /** Whether this PO still has any open QC-SCL claims */
    hasOpenClaims?: boolean;
}

export interface RecalculateFulfillmentResult {
    ordId: number;
    poNo: string;
    status: number;
    isClosed: boolean;
    action: 'NONE' | 'SYNCED' | 'AUTO_CLOSED' | 'REOPENED';
    allActiveLinesFulfilled: boolean;
    lines: Array<{
        orddId: number;
        lineNo: number;
        orderedQty: number;
        totalReceivedQty: number;
        openRejectQty: number;
        netGoodQty: number;
        isCancelled: boolean;
    }>;
}

@Injectable()
export class PoFulfillmentService {
    private readonly logger = new Logger(PoFulfillmentService.name);

    constructor(
        private readonly receivingRepo: ReceivingRepository,
        private readonly ordersService: OrdersService,
    ) {}

    private toQty(value: number | string | null | undefined): number {
        return Number(Number(value ?? 0).toFixed(4));
    }

    /**
     * คำนวณ NetGoodQty = TotalReceived - OpenRejectQty จากสำเนาถาวรใน PURSYS
     * Sync ยอดกลับไป backend-scm และสั่ง Auto-Close เมื่อครบ 100% ทุก Active Line
     * หรือ Reopen อัตโนมัติหากยอดลดลงต่ำกว่า 100% หลังปิดไปแล้ว (เช่น Reverse Tx TQTY < 0)
     */
    async recalculate(
        ordIdOrPoNo: number | string,
        options: RecalculateFulfillmentOptions = {},
    ): Promise<RecalculateFulfillmentResult | null> {
        const orderRes = await this.ordersService.findOne(String(ordIdOrPoNo));
        const order = orderRes?.data ?? orderRes;
        if (!order || !order.id) {
            this.logger.warn(
                `PO '${ordIdOrPoNo}' not found in SCM during fulfillment recalculation`,
            );
            return null;
        }

        const ordId = Number(order.id);
        const poNo: string = order.poNo;
        const details: any[] = Array.isArray(order.items)
            ? order.items
            : Array.isArray(order.details)
              ? order.details
              : [];

        const txsByOrd = await this.receivingRepo.findByOrdId(ordId);
        const txs =
            txsByOrd.length > 0
                ? txsByOrd
                : await this.receivingRepo.findByPoNo(poNo);

        // รวมยอดรับจากสำเนาถาวรใน PURSYS (Append-Only — ไม่หายแม้ AS400 Purge)
        const totalReceivedByLine = new Map<number, number>();
        for (const tx of txs) {
            if (!tx.ORDD_ID) continue;
            const prev = totalReceivedByLine.get(tx.ORDD_ID) ?? 0;
            totalReceivedByLine.set(
                tx.ORDD_ID,
                this.toQty(prev + this.toQty(tx.QTY)),
            );
        }

        let openRejectMap = options.openRejectByLine;
        let hasOpenClaims = options.hasOpenClaims;

        if (
            (openRejectMap === undefined || hasOpenClaims === undefined) &&
            typeof this.receivingRepo.getOpenClaimsSummaryByOrdId === 'function'
        ) {
            const summary =
                await this.receivingRepo.getOpenClaimsSummaryByOrdId(ordId);
            if (openRejectMap === undefined) {
                openRejectMap = summary.openRejectByLine;
            }
            if (hasOpenClaims === undefined) {
                hasOpenClaims = summary.hasOpenClaims;
            }
        }

        openRejectMap = openRejectMap ?? new Map<number, number>();
        hasOpenClaims = Boolean(hasOpenClaims);

        const lines = details.map((d) => {
            const orddId = Number(d.id ?? d.ORDD_ID);
            const lineNo = Number(d.lineNo ?? d.line ?? d.ORDD_LINE ?? 0);
            const orderedQty = this.toQty(d.quantity ?? d.qty ?? d.ORDD_QTY);
            const isCancelled = Boolean(
                d.isCancelled ?? Number(d.ORDD_CANCEL ?? 0) === 1,
            );
            const totalReceivedQty = this.toQty(
                totalReceivedByLine.get(orddId) ?? 0,
            );
            const openRejectQty = this.toQty(openRejectMap.get(orddId) ?? 0);
            const netGoodQty = this.toQty(
                Math.max(0, totalReceivedQty - openRejectQty),
            );

            return {
                orddId,
                lineNo,
                orderedQty,
                totalReceivedQty,
                openRejectQty,
                netGoodQty,
                isCancelled,
            };
        });

        const activeLines = lines.filter((l) => !l.isCancelled);
        const sourceSystem = options.sourceSystem || 'AS400_ITH';

        let currentStatus = Number(order.statusCode ?? order.ORD_STATUS ?? 1);
        let isClosed = Boolean(order.isClosed ?? currentStatus === 6);
        let action: RecalculateFulfillmentResult['action'] = 'NONE';

        if (lines.length > 0) {
            const syncRes = await this.ordersService.receiveSync(ordId, {
                items: lines.map((l) => ({
                    orddId: l.orddId,
                    netGoodQty: l.netGoodQty,
                    totalReceivedQty: l.totalReceivedQty,
                    openRejectQty: l.openRejectQty,
                })),
                sourceSystem,
                latestDocNo: options.latestDocNo ?? null,
                actorEmpNo: options.actorEmpNo ?? 'SYSTEM',
            });
            const syncData = syncRes?.data ?? syncRes;
            if (syncData) {
                currentStatus = Number(syncData.status ?? currentStatus);
                isClosed = Boolean(syncData.isClosed ?? isClosed);
                if (syncData.changed) {
                    action = 'SYNCED';
                }
            }
        }

        const allActiveLinesFulfilled =
            activeLines.length > 0 &&
            activeLines.every((l) => l.netGoodQty >= l.orderedQty);

        if (allActiveLinesFulfilled && !hasOpenClaims) {
            if (!isClosed) {
                const closeRes = await this.ordersService.closeOrder(ordId, {
                    sourceSystem,
                    latestDocNo: options.latestDocNo ?? null,
                    actorEmpNo: options.actorEmpNo ?? 'AUTO_CLOSE',
                });
                const closeData = closeRes?.data ?? closeRes;
                currentStatus = Number(closeData?.status ?? 6);
                isClosed = true;
                action = 'AUTO_CLOSED';
            }
        } else if (isClosed) {
            // มียอด Reverse Tx (TQTY < 0) หรือ QC Reject เกิดขึ้นหลัง Auto-Close → สั่ง Reopen
            const reopenRes = await this.ordersService.reopenOrder(ordId, {
                sourceSystem,
                latestDocNo: options.latestDocNo ?? null,
                actorEmpNo: options.actorEmpNo ?? 'SYSTEM',
                reason: hasOpenClaims
                    ? 'Open QC claim slip after PO auto-close'
                    : 'Net good quantity dropped below 100% (reverse receiving)',
            });
            const reopenData = reopenRes?.data ?? reopenRes;
            currentStatus = Number(reopenData?.status ?? 4);
            isClosed = false;
            action = 'REOPENED';
        }

        await this.receivingRepo.updatePoStatusForOrder(ordId, currentStatus);

        return {
            ordId,
            poNo,
            status: currentStatus,
            isClosed,
            action,
            allActiveLinesFulfilled,
            lines,
        };
    }

    /**
     * Alias สำหรับ Phase 3B (PUR-DBN): คำนวณ NetGoodQty ใหม่หลังลดยอด PO และปิด PO ทันทีหากครบ 100%
     */
    async recalculateAndCloseIfFull(
        ordIdOrPoNo: number | string,
        options: RecalculateFulfillmentOptions = {},
    ): Promise<RecalculateFulfillmentResult | null> {
        return this.recalculate(ordIdOrPoNo, options);
    }
}
