import { Injectable } from '@nestjs/common';
import {
    ReceivingHandoverStatus,
    ReceivingSourceSystem,
} from 'src/common/Entities/pursys/table/PO_RECEIVING_TRANSACTIONS.entity';
import { WhReceivingEventItemDto } from '../dto/receiving.dto';
import {
    IReceivingSourceAdapter,
    NormalizedReceivingTx,
} from '../interfaces/receiving-source-adapter.interface';

export const HANDOVER_LIFECYCLE_ORDER: Record<string, number> = {
    [ReceivingHandoverStatus.ARRIVED_AT_WH]: 1,
    [ReceivingHandoverStatus.READY_FOR_ISSUE]: 2,
    [ReceivingHandoverStatus.ISSUED_TO_DEPT]: 3,
};

@Injectable()
export class WhSystemAdapter
    implements IReceivingSourceAdapter<WhReceivingEventItemDto>
{
    readonly sourceSystem = ReceivingSourceSystem.WH_SYSTEM;

    normalizeHandoverStatus(
        status?: string | null,
    ): ReceivingHandoverStatus {
        const normalized = String(status || '')
            .trim()
            .toUpperCase();
        if (normalized === ReceivingHandoverStatus.ISSUED_TO_DEPT) {
            return ReceivingHandoverStatus.ISSUED_TO_DEPT;
        }
        if (normalized === ReceivingHandoverStatus.READY_FOR_ISSUE) {
            return ReceivingHandoverStatus.READY_FOR_ISSUE;
        }
        return ReceivingHandoverStatus.ARRIVED_AT_WH;
    }

    canTransitionHandover(
        currentStatus?: string | null,
        nextStatus?: string | null,
    ): boolean {
        if (!nextStatus) return false;
        const currRank =
            HANDOVER_LIFECYCLE_ORDER[
                this.normalizeHandoverStatus(currentStatus)
            ] ?? 0;
        const nextRank =
            HANDOVER_LIFECYCLE_ORDER[
                this.normalizeHandoverStatus(nextStatus)
            ] ?? 0;
        return nextRank > currRank;
    }

    normalize(
        raw: WhReceivingEventItemDto,
        actorEmpNo = 'WH_SYSTEM',
    ): NormalizedReceivingTx | null {
        const sourceTxId = String(raw?.sourceTxId || '').trim();
        const poNo = String(raw?.poNo || '').trim();
        const itemCode = String(raw?.itemCode || '').trim();
        const eventType = String(raw?.eventType || 'GOODS_RECEIVED')
            .trim()
            .toUpperCase();

        if (!sourceTxId || !poNo || !itemCode) {
            return null;
        }

        const qty = Number(raw.qty ?? 0);
        if (eventType !== 'HANDOVER_UPDATED' && (!Number.isFinite(qty) || qty === 0)) {
            return null;
        }

        const handoverStatus = this.normalizeHandoverStatus(raw.handoverStatus);
        const receivedAt = raw.receivedAt
            ? new Date(raw.receivedAt)
            : new Date();

        return {
            sourceSystem: this.sourceSystem,
            sourceTxId,
            poNo,
            ordId: raw.ordId ?? null,
            orddId: raw.orddId ?? null,
            poLineNo: raw.poLineNo ?? null,
            itemCode,
            itemDesc: raw.itemDesc?.trim() || null,
            qty: Number.isFinite(qty) ? Number(qty.toFixed(4)) : 0,
            unit: raw.unit?.trim() || null,
            warehouseCode: raw.warehouseCode?.trim() || null,
            locationCode: raw.locationCode?.trim() || null,
            lotNo: raw.lotNo?.trim() || null,
            invoiceNo: raw.invoiceNo?.trim() || null,
            docNo: raw.docNo?.trim() || null,
            handoverStatus,
            receivedAt: isNaN(receivedAt.getTime()) ? new Date() : receivedAt,
            recordedBy: raw.recordedBy?.trim() || actorEmpNo || 'WH_SYSTEM',
            rawPayload: {
                ...(raw as Record<string, any>),
                eventType,
            },
        };
    }

    normalizeBatch(
        events: WhReceivingEventItemDto[],
        actorEmpNo = 'WH_SYSTEM',
    ): NormalizedReceivingTx[] {
        const result: NormalizedReceivingTx[] = [];
        for (const ev of events || []) {
            const normalized = this.normalize(ev, actorEmpNo);
            if (normalized) {
                result.push(normalized);
            }
        }
        return result;
    }
}
