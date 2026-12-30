import { Injectable } from '@nestjs/common';
import { ITH } from 'src/common/Entities/datacenter/table/ITH.entity';
import {
    ReceivingHandoverStatus,
    ReceivingSourceSystem,
} from 'src/common/Entities/pursys/table/PO_RECEIVING_TRANSACTIONS.entity';
import {
    IReceivingSourceAdapter,
    NormalizedReceivingTx,
} from '../interfaces/receiving-source-adapter.interface';

export interface PoLineCandidate {
    orddId: number;
    lineNo: number;
    itemCode: string | null;
    description?: string | null;
    orderedQty: number;
    dueDate?: string | Date | null;
    isCancelled?: boolean;
}

export interface FifoAllocationSlice {
    orddId: number;
    lineNo: number;
    itemDesc?: string | null;
    qty: number;
}

@Injectable()
export class As400IthAdapter implements IReceivingSourceAdapter<ITH> {
    readonly sourceSystem = ReceivingSourceSystem.AS400_ITH;

    private trimOrNull(value: string | number | null | undefined): string | null {
        if (value === null || value === undefined) return null;
        const s = String(value).trim();
        return s.length > 0 ? s : null;
    }

    parseIthDate(ttdte: number | string | null | undefined): Date {
        const raw = String(ttdte ?? '').trim();
        if (/^\d{8}$/.test(raw)) {
            const year = Number(raw.slice(0, 4));
            const month = Number(raw.slice(4, 6)) - 1;
            const day = Number(raw.slice(6, 8));
            const dt = new Date(year, month, day, 0, 0, 0, 0);
            if (!Number.isNaN(dt.getTime())) {
                return dt;
            }
        }
        return new Date();
    }

    buildCompositeKey(row: Pick<ITH, 'TSEQ' | 'TTDTE' | 'TPROD' | 'TREF' | 'TORD'>): string {
        const seq = String(row.TSEQ ?? '').trim();
        const dt = String(row.TTDTE ?? '').trim();
        const prod = String(row.TPROD ?? '').trim();
        const ref = String(row.TREF ?? row.TORD ?? '').trim();
        return `${seq}_${dt}_${prod}_${ref}`;
    }

    normalize(row: ITH): NormalizedReceivingTx | null {
        const ttype = this.trimOrNull(row.TTYPE);
        if (ttype && ttype !== 'P') {
            return null;
        }

        const poNo = this.trimOrNull(row.TREF) || this.trimOrNull(row.TORD);
        const itemCode = this.trimOrNull(row.TPROD);
        const qty = Number(Number(row.TQTY ?? 0).toFixed(4));

        if (!poNo || !itemCode || qty === 0) {
            return null;
        }

        const sourceTxId = this.buildCompositeKey(row);
        const invoiceNo = this.trimOrNull(row.TCOM);

        return {
            sourceSystem: this.sourceSystem,
            sourceTxId,
            poNo,
            itemCode,
            qty,
            unit: this.trimOrNull(row.TUM),
            warehouseCode: this.trimOrNull(row.TWHS),
            locationCode: this.trimOrNull(row.TLOCT),
            lotNo: this.trimOrNull(row.TLOT),
            invoiceNo,
            docNo: invoiceNo || String(row.TSEQ ?? ''),
            handoverStatus: ReceivingHandoverStatus.ARRIVED_AT_WH,
            receivedAt: this.parseIthDate(row.TTDTE),
            recordedBy: this.trimOrNull(row.TUSER) || 'AS400',
            cursorValue: row.TSEQ,
            rawPayload: {
                TSEQ: row.TSEQ,
                TTYPE: row.TTYPE,
                TPROD: row.TPROD,
                TQTY: row.TQTY,
                TTDTE: row.TTDTE,
                TWHS: row.TWHS,
                TLOCT: row.TLOCT,
                TLOT: row.TLOT,
                TREF: row.TREF,
                TORD: row.TORD,
                TCOM: row.TCOM,
                TUSER: row.TUSER,
                TUM: row.TUM,
            },
        };
    }

    /**
     * จับคู่รายการรับเข้ากับ PO Line แบบ FIFO ตาม DUE_DATE / PO_LINE_NO
     * รองรับกรณี PO มี Item Code ซ้ำหลาย Line และรองรับ Reverse Tx (qty < 0)
     */
    allocateLinesFifo(
        poLines: PoLineCandidate[],
        itemCode: string,
        qty: number,
        alreadyAllocatedByLine: Map<number, number>,
    ): FifoAllocationSlice[] {
        const normalizedItem = itemCode.trim().toUpperCase();
        const matching = poLines
            .filter(
                (l) =>
                    !l.isCancelled &&
                    (l.itemCode || '').trim().toUpperCase() === normalizedItem,
            )
            .sort((a, b) => {
                const da = a.dueDate ? new Date(a.dueDate).getTime() : 0;
                const db = b.dueDate ? new Date(b.dueDate).getTime() : 0;
                if (da !== db) return da - db;
                return a.lineNo - b.lineNo;
            });

        if (matching.length === 0 || qty === 0) {
            return [];
        }

        const slices: FifoAllocationSlice[] = [];

        if (qty > 0) {
            let remaining = Number(qty.toFixed(4));
            for (let i = 0; i < matching.length && remaining > 0; i++) {
                const line = matching[i];
                const current = Number(
                    (alreadyAllocatedByLine.get(line.orddId) ?? 0).toFixed(4),
                );
                const capacity = Number(
                    Math.max(0, line.orderedQty - current).toFixed(4),
                );
                const isLast = i === matching.length - 1;
                const take = isLast ? remaining : Math.min(remaining, capacity);

                if (take > 0) {
                    slices.push({
                        orddId: line.orddId,
                        lineNo: line.lineNo,
                        itemDesc: line.description ?? null,
                        qty: Number(take.toFixed(4)),
                    });
                    alreadyAllocatedByLine.set(
                        line.orddId,
                        Number((current + take).toFixed(4)),
                    );
                    remaining = Number((remaining - take).toFixed(4));
                }
            }
        } else {
            // Reverse Tx (qty < 0): หักคืนย้อนกลับจาก Line ล่าสุดที่มีการรับเข้า (LIFO)
            let remainingAbs = Number(Math.abs(qty).toFixed(4));
            for (let i = matching.length - 1; i >= 0 && remainingAbs > 0; i--) {
                const line = matching[i];
                const current = Number(
                    (alreadyAllocatedByLine.get(line.orddId) ?? 0).toFixed(4),
                );
                const isFirst = i === 0;
                const deduct = isFirst
                    ? remainingAbs
                    : Math.min(remainingAbs, Math.max(0, current));

                if (deduct > 0) {
                    slices.push({
                        orddId: line.orddId,
                        lineNo: line.lineNo,
                        itemDesc: line.description ?? null,
                        qty: Number((-deduct).toFixed(4)),
                    });
                    alreadyAllocatedByLine.set(
                        line.orddId,
                        Number((current - deduct).toFixed(4)),
                    );
                    remainingAbs = Number((remainingAbs - deduct).toFixed(4));
                }
            }
        }

        return slices;
    }
}
