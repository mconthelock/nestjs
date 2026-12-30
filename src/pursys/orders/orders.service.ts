import {
    BadGatewayException,
    HttpException,
    Injectable,
    Logger,
} from '@nestjs/common';

@Injectable()
export class OrdersService {
    private readonly logger = new Logger(OrdersService.name);

    private get baseUrl(): string {
        return (process.env.SCM_API_URL || 'http://localhost:3002').replace(
            /\/$/,
            '',
        );
    }

    private get internalApiKey(): string {
        return process.env.INTERNAL_API_KEY || 'amec-scm-internal-dev-key';
    }

    private buildHeaders(includeJson = true): Record<string, string> {
        const headers: Record<string, string> = {
            'x-internal-api-key': this.internalApiKey,
        };
        if (includeJson) {
            headers['Content-Type'] = 'application/json';
        }
        return headers;
    }

    private async requestJson<T = any>(
        path: string,
        init: RequestInit = {},
    ): Promise<T> {
        const url = `${this.baseUrl}/api/v1/internal/orders${path}`;
        let res: Response;
        try {
            res = await fetch(url, {
                ...init,
                headers: {
                    ...this.buildHeaders(init.method !== 'GET'),
                    ...(init.headers as Record<string, string>),
                },
            });
        } catch (err: any) {
            this.logger.error(
                `Failed to reach SCM API (${url}): ${err?.message || err}`,
            );
            throw new BadGatewayException(
                'ไม่สามารถเชื่อมต่อระบบ SCM Backend ได้ในขณะนี้',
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
                parsed?.message || `SCM API error (HTTP ${res.status})`,
                res.status,
            );
        }

        return parsed as T;
    }

    private async requestBinary(path: string): Promise<{
        buffer: Buffer;
        contentType: string;
        contentDisposition: string | null;
    }> {
        const url = `${this.baseUrl}/api/v1/internal/orders${path}`;
        let res: Response;
        try {
            res = await fetch(url, {
                method: 'GET',
                headers: this.buildHeaders(false),
            });
        } catch (err: any) {
            this.logger.error(
                `Failed to reach SCM API (${url}): ${err?.message || err}`,
            );
            throw new BadGatewayException(
                'ไม่สามารถเชื่อมต่อระบบ SCM Backend ได้ในขณะนี้',
            );
        }

        if (!res.ok) {
            const text = await res.text();
            let message = `SCM API error (HTTP ${res.status})`;
            try {
                const parsed = JSON.parse(text);
                if (parsed?.message) message = parsed.message;
            } catch {
                if (text) message = text.slice(0, 300);
            }
            throw new HttpException(message, res.status);
        }

        const arrayBuffer = await res.arrayBuffer();
        return {
            buffer: Buffer.from(arrayBuffer),
            contentType:
                res.headers.get('content-type') || 'application/octet-stream',
            contentDisposition: res.headers.get('content-disposition'),
        };
    }

    async search(query: Record<string, any> = {}) {
        return this.requestJson('/search', {
            method: 'POST',
            body: JSON.stringify(query || {}),
        });
    }

    async getKpis() {
        return this.requestJson('/kpis', { method: 'GET' });
    }

    async findOne(id: string) {
        return this.requestJson(`/${encodeURIComponent(id)}`, {
            method: 'GET',
        });
    }

    async getAuditLogs(id: string) {
        return this.requestJson(`/${encodeURIComponent(id)}/audit-logs`, {
            method: 'GET',
        });
    }

    async exportAuditLogsCsv(id: string) {
        return this.requestBinary(
            `/${encodeURIComponent(id)}/audit-logs/export`,
        );
    }

    async exportPoPdf(id: string) {
        return this.requestBinary(`/${encodeURIComponent(id)}/export/pdf`);
    }

    async exportPoEdi(id: string) {
        return this.requestJson(`/${encodeURIComponent(id)}/export/edi`, {
            method: 'GET',
        });
    }

    async reviseOrder(
        id: string,
        body?: { actorName?: string; empNo?: string },
    ) {
        return this.requestJson(`/${encodeURIComponent(id)}/revise`, {
            method: 'POST',
            body: JSON.stringify(body || {}),
        });
    }

    async receiveSync(
        id: number | string,
        payload: {
            items: Array<{
                orddId: number;
                netGoodQty: number;
                totalReceivedQty?: number;
                openRejectQty?: number;
            }>;
            sourceSystem: string;
            latestDocNo?: string | null;
            actorEmpNo?: string | null;
        },
    ) {
        return this.requestJson(`/${encodeURIComponent(String(id))}/receive-sync`, {
            method: 'POST',
            body: JSON.stringify(payload),
        });
    }

    async closeOrder(
        id: number | string,
        payload: {
            sourceSystem?: string | null;
            latestDocNo?: string | null;
            actorEmpNo?: string | null;
            reason?: string | null;
        } = {},
    ) {
        return this.requestJson(`/${encodeURIComponent(String(id))}/close`, {
            method: 'POST',
            body: JSON.stringify(payload),
        });
    }

    async reopenOrder(
        id: number | string,
        payload: {
            sourceSystem?: string | null;
            latestDocNo?: string | null;
            actorEmpNo?: string | null;
            reason?: string | null;
        } = {},
    ) {
        return this.requestJson(`/${encodeURIComponent(String(id))}/reopen`, {
            method: 'POST',
            body: JSON.stringify(payload),
        });
    }

    async debitNoteAdjust(
        id: number | string,
        payload: {
            dbnNo: string;
            wfFormKey?: string | null;
            sclNo?: string | null;
            actorEmpNo?: string | null;
            items: Array<{
                orddId: number;
                reduceQty: number;
            }>;
        },
    ) {
        return this.requestJson(
            `/${encodeURIComponent(String(id))}/debit-note-adjust`,
            {
                method: 'POST',
                body: JSON.stringify(payload),
            },
        );
    }

    async createFromPr(payload: {
        prNo: string;
        poDate: string;
        ordType?: number;
        buyerEmpNo?: string | null;
        buyerComment?: string | null;
        groups: Array<{
            vendorCode: string;
            vendorName?: string | null;
            currency?: string;
            items: Array<{
                line: number;
                item?: string | null;
                itemCode?: string | null;
                description: string;
                qty: number;
                unit?: string;
                price: number;
                dueDate: string;
                buyerComment?: string | null;
            }>;
        }>;
    }): Promise<{
        status?: boolean;
        data?: {
            prNo: string;
            idempotent?: boolean;
            createdCount: number;
            orders: Array<{
                ordId: number;
                poNo: string;
                vendorCode: string;
                totalAmount: number;
                status: number;
            }>;
        };
    }> {
        return this.requestJson('/from-pr', {
            method: 'POST',
            body: JSON.stringify(payload),
        });
    }
}
