import {
    BadGatewayException,
    HttpException,
    Injectable,
    Logger,
} from '@nestjs/common';

export enum QcClaimStatus {
    DRAFT = 'DRAFT',
    PENDING_APPROVAL = 'PENDING_APPROVAL',
    ISSUED_TO_VENDOR = 'ISSUED_TO_VENDOR',
    WAITING_REPLACEMENT = 'WAITING_REPLACEMENT',
    WAITING_DEBIT_NOTE = 'WAITING_DEBIT_NOTE',
    CLOSED_BY_REPLACEMENT = 'CLOSED_BY_REPLACEMENT',
    CLOSED_BY_DEBIT_NOTE = 'CLOSED_BY_DEBIT_NOTE',
    REJECTED = 'REJECTED',
    CANCELLED = 'CANCELLED',
}

export const OPEN_QC_CLAIM_STATUSES: QcClaimStatus[] = [
    QcClaimStatus.ISSUED_TO_VENDOR,
    QcClaimStatus.WAITING_REPLACEMENT,
    QcClaimStatus.WAITING_DEBIT_NOTE,
];

export interface ClaimSearchFilter {
    status?: string;
    poNo?: string;
    ordId?: number;
    deptCode?: string;
    keyword?: string;
    page?: number;
    limit?: number;
}

export interface ClaimSlipItemRecord {
    ID: number;
    CLAIM_SLIP_ID: number;
    ORDD_ID: number | null;
    PO_LINE_NO: number | null;
    ITEM_CATEGORY: string | null;
    ITEM_CODE: string;
    ITEM_DESC: string | null;
    RECEIVED_QTY: number;
    REJECT_QTY: number;
    REPLACEMENT_RECEIVED_QTY: number;
    DEBIT_NOTE_QTY: number;
    UNIT: string | null;
    UNIT_PRICE: number | null;
    CURRENCY: string | null;
    ESTIMATED_CLAIM_AMOUNT: number | null;
    TROUBLE_CODE: string | null;
    MODEL_CODE: string | null;
    DEFECT_DETAIL: string | null;
}

export interface ClaimSlipRecord {
    ID: number;
    SCL_NO: string;
    WF_FORM_KEY: string | null;
    CLAIM_MODE: 'PO' | 'MANUAL';
    MAIN_CSID: number;
    MAIN_CSNUM: string;
    ORD_ID: number | null;
    PO_NO: string | null;
    VENDOR_CODE: string | null;
    INVOICE_NO: string | null;
    DEPT_CODE: string | null;
    STATUS: QcClaimStatus;
    RESOLUTION_TYPE: string | null;
    VENDOR_STATUS: string | null;
    REPLACEMENT_DUE_DATE: string | null;
    AMEC_OPINION: string | null;
    REMARK: string | null;
    CURRENCY: string;
    DOCUMENT_STATUS: number;
    items: ClaimSlipItemRecord[];
    scmDetail?: any;
}

export interface ScmPublishClaimPayload {
    mainCsId?: number | null;
    sclNo: string;
    wfFormKey?: string | null;
    claimMode?: 'PO' | 'MANUAL';
    documentStatus?: number;
    ordId?: number | null;
    poNo?: string | null;
    vendorCode?: string;
    currency?: string;
    amecOpinion?: string | null;
    content?: string | null;
    remark?: string | null;
    location?: string | null;
    actorEmpNo?: string | null;
    items: Array<{
        orddId?: number | null;
        lineNo?: number | null;
        itemCategory?: string | null;
        itemCode?: string;
        itemName?: string | null;
        description?: string | null;
        receivedQty?: number;
        rejectQty: number;
        unit?: string | null;
        unitPrice?: number | null;
        claimValue?: number | null;
        invoiceNo?: string | null;
        troubleCode?: string | null;
        modelCode?: string | null;
        defectDetail?: string | null;
    }>;
    attachments?: Array<{
        fileName: string;
        originalName: string;
        fileSize?: string;
        fileType?: string;
    }>;
}

export function deriveClaimStatus(scm: any): QcClaimStatus {
    const docStatus = Number(scm?.documentStatus ?? scm?.DOCUMENT_STATUS ?? 1);
    const resType =
        scm?.vendorResponse?.resolutionType ??
        scm?.MAIN_RESOLUTION_TYPE ??
        null;

    switch (docStatus) {
        case 1:
            return QcClaimStatus.DRAFT;
        case 2:
            return QcClaimStatus.PENDING_APPROVAL;
        case 10:
            return QcClaimStatus.ISSUED_TO_VENDOR;
        case 12:
            return resType === 'REPLACEMENT'
                ? QcClaimStatus.WAITING_REPLACEMENT
                : QcClaimStatus.WAITING_DEBIT_NOTE;
        case 13:
            return QcClaimStatus.ISSUED_TO_VENDOR;
        case 15:
            return QcClaimStatus.REJECTED;
        case 17:
            return QcClaimStatus.CANCELLED;
        case 20:
            return QcClaimStatus.CLOSED_BY_REPLACEMENT;
        case 21:
            return QcClaimStatus.CLOSED_BY_DEBIT_NOTE;
        default:
            return QcClaimStatus.ISSUED_TO_VENDOR;
    }
}

export function mapScmClaimToRecord(scm: any): ClaimSlipRecord {
    const mainCsId = Number(scm.mainCsId ?? scm.MAIN_CSID ?? 0);
    const status = deriveClaimStatus(scm);
    const vr = scm.vendorResponse || {};
    const supplierStatus = vr.supplierStatus ?? scm.MAIN_SUPPLIER_STATUS ?? null;
    const vendorStatus =
        supplierStatus === 12
            ? 'ACCEPTED'
            : supplierStatus === 13
              ? 'REJECTED'
              : null;
    const currency = scm.currency || scm.MAIN_CURRENCY || 'THB';
    const rawItems: any[] = Array.isArray(scm.items) ? scm.items : [];
    const ordId =
        scm.ordId !== undefined && scm.ordId !== null
            ? Number(scm.ordId)
            : null;
    const isClosedByRepl = status === QcClaimStatus.CLOSED_BY_REPLACEMENT;
    const isClosedByDbn = status === QcClaimStatus.CLOSED_BY_DEBIT_NOTE;

    const items: ClaimSlipItemRecord[] = rawItems.map((it) => {
        const rejectQty = Number(it.rejectQty ?? it.ITEM_REJECT_QTY ?? 0);
        return {
            ID: Number(it.itemId ?? it.ITEM_ID ?? 0),
            CLAIM_SLIP_ID: mainCsId,
            ORDD_ID:
                it.orddId !== undefined && it.orddId !== null
                    ? Number(it.orddId)
                    : null,
            PO_LINE_NO:
                it.poLineNo !== undefined && it.poLineNo !== null
                    ? Number(it.poLineNo)
                    : null,
            ITEM_CATEGORY: it.itemCategory ?? null,
            ITEM_CODE: it.itemCode ?? it.ORDD_ITEMCODE ?? '',
            ITEM_DESC: it.description ?? it.ORDD_DESCRIPTION ?? null,
            RECEIVED_QTY: Number(it.receivedQty ?? it.ORDD_RECEIVED_QTY ?? 0),
            REJECT_QTY: rejectQty,
            REPLACEMENT_RECEIVED_QTY: isClosedByRepl ? rejectQty : 0,
            DEBIT_NOTE_QTY: isClosedByDbn ? rejectQty : 0,
            UNIT: it.unit ?? it.ORDD_UNIT ?? null,
            UNIT_PRICE:
                it.unitPrice !== undefined && it.unitPrice !== null
                    ? Number(it.unitPrice)
                    : null,
            CURRENCY: currency,
            ESTIMATED_CLAIM_AMOUNT:
                it.claimValue !== undefined && it.claimValue !== null
                    ? Number(it.claimValue)
                    : null,
            TROUBLE_CODE: it.trouble ?? it.ITEM_TROUBLE ?? null,
            MODEL_CODE: it.model ?? it.ITEM_MODEL ?? null,
            DEFECT_DETAIL: it.buyerComment ?? it.ITEM_BUYERCOMMENT ?? null,
        };
    });

    const firstInvoice =
        rawItems.find((i) => i.invoiceNo)?.invoiceNo ?? null;

    return {
        ID: mainCsId,
        MAIN_CSID: mainCsId,
        MAIN_CSNUM: scm.mainCsNum ?? scm.sclNo ?? '',
        SCL_NO: scm.sclNo ?? scm.mainCsNum ?? '',
        WF_FORM_KEY: scm.wfFormKey ?? null,
        CLAIM_MODE: ordId ? 'PO' : 'MANUAL',
        ORD_ID: ordId,
        PO_NO: scm.poNo ?? null,
        VENDOR_CODE: scm.vendorCode ?? null,
        INVOICE_NO: firstInvoice,
        DEPT_CODE: null,
        STATUS: status,
        RESOLUTION_TYPE: vr.resolutionType ?? scm.MAIN_RESOLUTION_TYPE ?? null,
        VENDOR_STATUS: vendorStatus,
        REPLACEMENT_DUE_DATE:
            vr.replacementDate ?? scm.MAIN_REPLACEMENT_DATE ?? null,
        AMEC_OPINION: scm.amecOpinion ?? null,
        REMARK: scm.remark ?? null,
        CURRENCY: currency,
        DOCUMENT_STATUS: Number(scm.documentStatus ?? 1),
        items,
        scmDetail: scm,
    };
}

@Injectable()
export class ScmClaimsClientService {
    private readonly logger = new Logger(ScmClaimsClientService.name);

    private get baseUrl(): string {
        return (process.env.SCM_API_URL || 'http://localhost:3002').replace(
            /\/$/,
            '',
        );
    }

    private get internalApiKey(): string {
        return process.env.INTERNAL_API_KEY || 'amec-scm-internal-dev-key';
    }

    private async requestJson<T = any>(
        path: string,
        init: RequestInit = {},
    ): Promise<T> {
        const url = `${this.baseUrl}/api/v1/internal${path}`;
        const headers: Record<string, string> = {
            'x-internal-api-key': this.internalApiKey,
            ...(init.method && init.method !== 'GET'
                ? { 'Content-Type': 'application/json' }
                : {}),
            ...((init.headers as Record<string, string>) || {}),
        };

        let res: Response;
        try {
            res = await fetch(url, { ...init, headers });
        } catch (err: any) {
            this.logger.error(
                `Failed to reach SCM Claims API (${url}): ${err?.message || err}`,
            );
            throw new BadGatewayException(
                'ไม่สามารถเชื่อมต่อระบบ SCM Backend (Claims) ได้ในขณะนี้',
            );
        }

        const text = await res.text();
        let parsed: any = null;
        try {
            parsed = text ? JSON.parse(text) : null;
        } catch {
            parsed = { message: text };
        }

        if (!res.ok) {
            throw new HttpException(
                parsed?.message || `SCM Claims API error (HTTP ${res.status})`,
                res.status,
            );
        }

        return parsed as T;
    }

    async getMasters() {
        const res = await this.requestJson('/claims/masters', {
            method: 'GET',
        });
        return res?.data ?? res;
    }

    async saveDraft(payload: ScmPublishClaimPayload): Promise<ClaimSlipRecord> {
        const res = await this.requestJson('/claims/draft', {
            method: 'POST',
            body: JSON.stringify(payload),
        });
        return mapScmClaimToRecord(res?.data ?? res);
    }

    async publishClaim(payload: ScmPublishClaimPayload): Promise<{
        mainCsId: number;
        mainCsNum: string;
        documentStatus: number;
    }> {
        const res = await this.requestJson('/claims', {
            method: 'POST',
            body: JSON.stringify(payload),
        });
        return res?.data ?? res;
    }

    async updatePricing(
        mainCsId: number,
        items: Array<{ itemId: number; unitPrice: number; currency?: string }>,
    ): Promise<ClaimSlipRecord> {
        const res = await this.requestJson(`/claims/${mainCsId}/pricing`, {
            method: 'POST',
            body: JSON.stringify({ items }),
        });
        return mapScmClaimToRecord(res?.data ?? res);
    }

    async updateStatus(
        mainCsId: number,
        action: 'RETURNED' | 'REJECTED' | 'CANCELLED',
        remark?: string,
    ): Promise<ClaimSlipRecord> {
        const res = await this.requestJson(`/claims/${mainCsId}/status`, {
            method: 'POST',
            body: JSON.stringify({ action, remark }),
        });
        return mapScmClaimToRecord(res?.data ?? res);
    }

    async searchClaims(filter: ClaimSearchFilter = {}) {
        const res = await this.requestJson('/claims/search', {
            method: 'POST',
            body: JSON.stringify(filter),
        });
        const rows = Array.isArray(res?.data) ? res.data : [];
        let mapped = rows.map(mapScmClaimToRecord);
        if (filter.status) {
            mapped = mapped.filter((c) => c.STATUS === filter.status);
        }
        return {
            data: mapped,
            pagination: res?.pagination ?? {
                page: filter.page || 1,
                limit: filter.limit || 50,
                total: mapped.length,
                totalPages: 1,
            },
        };
    }

    async getClaimDetail(mainCsId: number): Promise<ClaimSlipRecord> {
        const res = await this.requestJson(`/claims/${mainCsId}`, {
            method: 'GET',
        });
        return mapScmClaimToRecord(res?.data ?? res);
    }

    async getClaimByWfFormKey(
        wfFormKey: string,
    ): Promise<ClaimSlipRecord | null> {
        const res = await this.requestJson(
            `/claims/by-form/${encodeURIComponent(wfFormKey)}`,
            { method: 'GET' },
        );
        const data = res?.data ?? null;
        return data ? mapScmClaimToRecord(data) : null;
    }

    async getClaimBySclNo(sclNo: string): Promise<ClaimSlipRecord | null> {
        const res = await this.requestJson(
            `/claims/by-scl/${encodeURIComponent(sclNo)}`,
            { method: 'GET' },
        );
        const data = res?.data ?? null;
        return data ? mapScmClaimToRecord(data) : null;
    }

    async getOrderClaims(ordId: number): Promise<ClaimSlipRecord[]> {
        const res = await this.requestJson(`/orders/${ordId}/claims`, {
            method: 'GET',
        });
        const rows = Array.isArray(res?.data) ? res.data : [];
        return rows.map(mapScmClaimToRecord);
    }

    async getClaimsByOrderIds(
        ordIds: number[],
        openOnly = false,
    ): Promise<ClaimSlipRecord[]> {
        if (!ordIds.length) return [];
        const res = await this.requestJson('/claims/by-orders', {
            method: 'POST',
            body: JSON.stringify({ ordIds, openOnly }),
        });
        const rows = Array.isArray(res?.data) ? res.data : [];
        return rows.map(mapScmClaimToRecord);
    }

    async countOpenClaims(): Promise<number> {
        const res = await this.requestJson('/claims/open-count', {
            method: 'GET',
        });
        return Number(res?.data?.count ?? res?.count ?? 0);
    }

    async getOpenRejectSummaryByOrdId(ordId: number): Promise<{
        openRejectByLine: Map<number, number>;
        hasOpenClaims: boolean;
        openClaims: ClaimSlipRecord[];
    }> {
        const allClaims = await this.getOrderClaims(ordId);
        const openClaims = allClaims.filter((c) =>
            OPEN_QC_CLAIM_STATUSES.includes(c.STATUS),
        );
        const openRejectByLine = new Map<number, number>();

        for (const claim of openClaims) {
            for (const item of claim.items || []) {
                if (!item.ORDD_ID) continue;
                const openQty = Math.max(
                    0,
                    Number(item.REJECT_QTY || 0) -
                        Number(item.REPLACEMENT_RECEIVED_QTY || 0) -
                        Number(item.DEBIT_NOTE_QTY || 0),
                );
                if (openQty > 0) {
                    const prev = openRejectByLine.get(item.ORDD_ID) ?? 0;
                    openRejectByLine.set(
                        item.ORDD_ID,
                        Number((prev + openQty).toFixed(4)),
                    );
                }
            }
        }

        return {
            openRejectByLine,
            hasOpenClaims: openClaims.length > 0,
            openClaims,
        };
    }

    async closeClaim(
        mainCsId: number,
        payload: {
            resolutionType?: 'REPLACEMENT' | 'DEBIT_NOTE';
            referenceNo?: string;
            remark?: string;
            actorEmpNo?: string;
        } = {},
    ) {
        const res = await this.requestJson(`/claims/${mainCsId}/close`, {
            method: 'POST',
            body: JSON.stringify(payload),
        });
        return res?.data ?? res;
    }
}
