import {
    ReceivingHandoverStatus,
    ReceivingSourceSystem,
} from 'src/common/Entities/pursys/table/PO_RECEIVING_TRANSACTIONS.entity';

export interface NormalizedReceivingTx {
    sourceSystem: ReceivingSourceSystem | string;
    sourceTxId: string;
    poNo: string;
    poLineNo?: number | null;
    ordId?: number | null;
    orddId?: number | null;
    itemCode: string;
    itemDesc?: string | null;
    qty: number;
    unit?: string | null;
    warehouseCode?: string | null;
    locationCode?: string | null;
    lotNo?: string | null;
    invoiceNo?: string | null;
    docNo?: string | null;
    handoverStatus?: ReceivingHandoverStatus | string;
    receivedAt: Date;
    recordedBy?: string | null;
    rawPayload?: Record<string, any> | null;
    cursorValue?: string | number | null;
}

export interface IReceivingSourceAdapter<TRaw = any> {
    readonly sourceSystem: string;
    normalize(raw: TRaw): NormalizedReceivingTx | null;
}
