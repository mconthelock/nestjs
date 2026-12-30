import {
    BadGatewayException,
    HttpException,
    Injectable,
    Logger,
} from '@nestjs/common';

export interface ScmMasterUser {
    USR_ID: number;
    USR_LOGIN: string;
    USR_NAME: string;
    USR_EMAIL: string;
    USR_STATUS: number;
    GROUPS: number;
    VENDORS: number | null;
    VND_CODE: string;
    VND_NAME: string | null;
    PROD_ID: string | null;
    USR_PIC: number | null;
    USR_PIC_EMAIL: string | null;
    USR_PDPA: number;
    USR_REGISTDATE: string | null;
    USR_LASTLOGIN: string | null;
    USR_LASTUPDATE: string | null;
}

@Injectable()
export class ScmUsersClientService {
    private readonly logger = new Logger(ScmUsersClientService.name);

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
        const url = `${this.baseUrl}/api/v1/internal/users${path}`;
        const headers: Record<string, string> = {
            'x-internal-api-key': this.internalApiKey,
            ...(init.method && init.method !== 'GET'
                ? { 'Content-Type': 'application/json' }
                : {}),
            ...(init.headers as Record<string, string>),
        };

        let res: Response;
        try {
            res = await fetch(url, { ...init, headers });
        } catch (err: any) {
            this.logger.error(
                `Failed to reach SCM Users API (${url}): ${err?.message || err}`,
            );
            throw new BadGatewayException(
                'ไม่สามารถเชื่อมต่อระบบ SCM Backend (USERS) ได้ในขณะนี้',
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
                parsed?.message || `SCM Users API error (HTTP ${res.status})`,
                res.status,
            );
        }

        return (parsed?.data !== undefined ? parsed.data : parsed) as T;
    }

    async searchUsers(filters: Record<string, any> = {}): Promise<ScmMasterUser[]> {
        const data = await this.requestJson<ScmMasterUser[]>('/search', {
            method: 'POST',
            body: JSON.stringify(filters || {}),
        });
        return Array.isArray(data) ? data : [];
    }

    async getUserById(id: number): Promise<ScmMasterUser> {
        return this.requestJson<ScmMasterUser>(`/${id}`, { method: 'GET' });
    }

    async createUser(payload: {
        USR_LOGIN: string;
        USR_NAME: string;
        USR_EMAIL: string;
        VND_CODE?: string;
        VND_NAME?: string;
        USR_STATUS?: number;
        GROUPS?: number;
        PROD_ID?: string | null;
    }): Promise<ScmMasterUser> {
        return this.requestJson<ScmMasterUser>('', {
            method: 'POST',
            body: JSON.stringify(payload),
        });
    }

    async updateUser(
        id: number,
        payload: {
            USR_LOGIN?: string;
            USR_NAME?: string;
            USR_EMAIL?: string;
            VND_CODE?: string;
            USR_STATUS?: number;
            GROUPS?: number;
            PROD_ID?: string | null;
        },
    ): Promise<ScmMasterUser> {
        return this.requestJson<ScmMasterUser>(`/${id}`, {
            method: 'PATCH',
            body: JSON.stringify(payload),
        });
    }

    async deactivateUser(id: number): Promise<ScmMasterUser> {
        return this.requestJson<ScmMasterUser>(`/${id}/deactivate`, {
            method: 'POST',
        });
    }

    async resetPassword(id: number): Promise<any> {
        return this.requestJson(`/${id}/reset-password`, {
            method: 'POST',
        });
    }
}
