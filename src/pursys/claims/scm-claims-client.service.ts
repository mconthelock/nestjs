import {
    BadGatewayException,
    HttpException,
    Injectable,
    Logger,
} from '@nestjs/common';

export interface ScmPublishClaimPayload {
    mainCsId?: number | null;
    sclNo: string;
    wfFormKey?: string | null;
    ordId: number;
    poNo?: string;
    vendorCode?: string;
    currency?: string;
    amecOpinion?: string | null;
    content?: string | null;
    remark?: string | null;
    actorEmpNo?: string | null;
    items: Array<{
        orddId: number;
        lineNo?: number | null;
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

    async getClaimDetail(mainCsId: number) {
        const res = await this.requestJson(`/claims/${mainCsId}`, {
            method: 'GET',
        });
        return res?.data ?? res;
    }

    async getOrderClaims(ordId: number) {
        const res = await this.requestJson(`/orders/${ordId}/claims`, {
            method: 'GET',
        });
        return res?.data ?? res;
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
