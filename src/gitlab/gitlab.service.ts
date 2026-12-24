import { HttpService } from '@nestjs/axios';
import {
    BadGatewayException,
    Injectable,
    ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AxiosRequestConfig } from 'axios';
import * as https from 'https';
import { firstValueFrom } from 'rxjs';
import {
    ListGitlabMergeRequestsDto,
    ListGitlabProjectsDto,
} from './dto/gitlab-query.dto';

export interface GitlabProjectItem {
    id: number;
    name: string;
    name_with_namespace: string;
    path_with_namespace: string;
    default_branch: string | null;
    web_url: string;
    last_activity_at: string | null;
}

export interface GitlabMergeRequestItem {
    iid: number;
    title: string;
    state: string;
    source_branch: string;
    target_branch: string;
    created_at: string | null;
    merged_at: string | null;
    updated_at: string | null;
    web_url: string;
    author: { name: string; username: string } | null;
    merged_by: { name: string; username: string } | null;
}

export interface GitlabChangedFile {
    path: string;
    old_path?: string;
    status: 'added' | 'modified' | 'deleted' | 'renamed';
}

export interface GitlabMergeRequestDetail extends GitlabMergeRequestItem {
    description: string;
    first_commit_at: string | null;
    last_commit_at: string | null;
    commits: Array<{
        short_id: string;
        title: string;
        author_name: string;
        committed_date: string | null;
    }>;
    changed_files: GitlabChangedFile[];
    release_notes: string;
    before_release: string;
    after_release: string;
}

@Injectable()
export class GitlabService {
    constructor(
        private readonly http: HttpService,
        private readonly config: ConfigService,
    ) {}

    private getBaseUrl(): string {
        return String(this.config.get<string>('GITLAB_URL') || '')
            .trim()
            .replace(/\/+$/, '');
    }

    private getToken(): string {
        return String(this.config.get<string>('GITLAB_TOKEN') || '').trim();
    }

    private getTimeoutMs(): number {
        const raw = Number(this.config.get<string>('GITLAB_TIMEOUT_MS'));
        return Number.isFinite(raw) && raw > 0 ? raw : 10000;
    }

    private buildAxiosConfig(
        params?: Record<string, string | number | boolean | undefined>,
    ): AxiosRequestConfig {
        const token = this.getToken();
        const rejectUnauthorized =
            String(
                this.config.get<string>('GITLAB_REJECT_UNAUTHORIZED') ?? 'true',
            ).toLowerCase() !== 'false';
        const useProxy =
            String(
                this.config.get<string>('GITLAB_USE_PROXY') ?? 'false',
            ).toLowerCase() === 'true';

        const cleanParams: Record<string, string | number | boolean> = {};
        if (params) {
            for (const [k, v] of Object.entries(params)) {
                if (v !== undefined && v !== null && v !== '') {
                    cleanParams[k] = v;
                }
            }
        }

        const config: AxiosRequestConfig = {
            headers: {
                'PRIVATE-TOKEN': token,
                Accept: 'application/json',
            },
            params: cleanParams,
            timeout: this.getTimeoutMs(),
            httpsAgent: new https.Agent({ rejectUnauthorized }),
        };

        // Bypass HTTP_PROXY/HTTPS_PROXY by default for internal self-hosted GitLab
        if (!useProxy) {
            config.proxy = false;
        }

        return config;
    }

    private assertConfigured(): { baseUrl: string; token: string } {
        const baseUrl = this.getBaseUrl();
        const token = this.getToken();
        if (!baseUrl || !token) {
            throw new ServiceUnavailableException(
                'GitLab integration is not configured (missing GITLAB_URL or GITLAB_TOKEN).',
            );
        }
        return { baseUrl, token };
    }

    private async gitlabGet<T>(
        path: string,
        params?: Record<string, string | number | boolean | undefined>,
    ): Promise<T> {
        const { baseUrl } = this.assertConfigured();
        const url = `${baseUrl}/api/v4${path}`;
        try {
            const response = await firstValueFrom(
                this.http.get<T>(url, this.buildAxiosConfig(params)),
            );
            return response.data;
        } catch (err: any) {
            if (err instanceof ServiceUnavailableException) throw err;
            const status = err?.response?.status;
            const code = String(err?.code || '');
            const detail =
                err?.response?.data?.message ||
                err?.response?.data?.error ||
                err?.message ||
                'Unknown GitLab error';
            const detailStr =
                typeof detail === 'string' ? detail : JSON.stringify(detail);

            if (status) {
                throw new BadGatewayException(
                    `GitLab API error (${status}): ${detailStr}`,
                );
            }

            const isTlsError = /CERT|SELF_SIGNED|UNABLE_TO_VERIFY/i.test(
                `${code} ${detailStr}`,
            );
            const tlsHint = isTlsError
                ? ' (If using an internal/self-signed certificate, set GITLAB_REJECT_UNAUTHORIZED=false in API .env)'
                : '';
            throw new BadGatewayException(
                `Cannot connect to GitLab (${baseUrl}): ${detailStr}${tlsHint}`,
            );
        }
    }

    async checkHealth(): Promise<{
        configured: boolean;
        reachable: boolean;
        url: string | null;
        version?: string;
        error?: string;
    }> {
        const baseUrl = this.getBaseUrl();
        const token = this.getToken();
        if (!baseUrl || !token) {
            return {
                configured: false,
                reachable: false,
                url: baseUrl || null,
                error: 'Missing GITLAB_URL or GITLAB_TOKEN in API .env',
            };
        }

        try {
            const data = await this.gitlabGet<{ version?: string }>('/version');
            return {
                configured: true,
                reachable: true,
                url: baseUrl,
                version: data?.version,
            };
        } catch (err: any) {
            return {
                configured: true,
                reachable: false,
                url: baseUrl,
                error: err?.message || 'GitLab unreachable',
            };
        }
    }

    async listProjects(
        query: ListGitlabProjectsDto = {},
    ): Promise<GitlabProjectItem[]> {
        const rows = await this.gitlabGet<any[]>('/projects', {
            membership: query.membership ?? true,
            simple: true,
            order_by: 'last_activity_at',
            sort: 'desc',
            per_page: query.per_page ?? 50,
            search: query.search?.trim() || undefined,
        });

        if (!Array.isArray(rows)) return [];
        return rows.map((p) => ({
            id: p.id,
            name: p.name,
            name_with_namespace: p.name_with_namespace || p.name,
            path_with_namespace: p.path_with_namespace,
            default_branch: p.default_branch ?? null,
            web_url: p.web_url,
            last_activity_at: p.last_activity_at ?? null,
        }));
    }

    async listMergeRequests(
        projectId: string,
        query: ListGitlabMergeRequestsDto = {},
    ): Promise<GitlabMergeRequestItem[]> {
        const encodedProject = encodeURIComponent(String(projectId).trim());
        const rows = await this.gitlabGet<any[]>(
            `/projects/${encodedProject}/merge_requests`,
            {
                state: query.state ?? 'merged',
                order_by: 'updated_at',
                sort: 'desc',
                per_page: query.per_page ?? 30,
                search: query.search?.trim() || undefined,
            },
        );

        if (!Array.isArray(rows)) return [];
        return rows.map((mr) => this.mapMergeRequestSummary(mr));
    }

    async getMergeRequestDetail(
        projectId: string,
        mrIid: number,
    ): Promise<GitlabMergeRequestDetail> {
        const encodedProject = encodeURIComponent(String(projectId).trim());
        const basePath = `/projects/${encodedProject}/merge_requests/${mrIid}`;

        const [mr, commitsRaw, diffsRaw] = await Promise.all([
            this.gitlabGet<any>(basePath),
            this.gitlabGet<any[]>(`${basePath}/commits`, { per_page: 50 }).catch(
                () => [],
            ),
            this.fetchMergeRequestDiffs(basePath),
        ]);

        const summary = this.mapMergeRequestSummary(mr);
        const description = String(mr?.description || '').trim();
        const commits = (Array.isArray(commitsRaw) ? commitsRaw : []).map((c) => ({
            short_id: c.short_id || String(c.id || '').slice(0, 8),
            title: String(c.title || '').trim(),
            author_name: String(c.author_name || '').trim(),
            committed_date: c.committed_date ?? null,
        }));

        const commitDates = commits
            .map((c) => c.committed_date)
            .filter((d): d is string => Boolean(d))
            .sort();
        const first_commit_at = commitDates[0] ?? null;
        const last_commit_at =
            commitDates.length > 0 ? commitDates[commitDates.length - 1] : null;

        const changed_files = this.mapChangedFiles(diffsRaw);
        const detailInput = {
            ...summary,
            description,
            commits,
            changed_files,
        };
        const release_notes = this.formatReleaseNotes(detailInput);
        const before_release = this.formatBeforeRelease(detailInput);
        const after_release = this.formatAfterRelease(detailInput);

        return {
            ...summary,
            description,
            first_commit_at,
            last_commit_at,
            commits,
            changed_files,
            release_notes,
            before_release,
            after_release,
        };
    }

    private async fetchMergeRequestDiffs(basePath: string): Promise<any[]> {
        try {
            const diffs = await this.gitlabGet<any[]>(`${basePath}/diffs`, {
                per_page: 100,
            });
            if (Array.isArray(diffs)) return diffs;
        } catch {
            // Fallback for older self-hosted GitLab (< 15.7) where /diffs does not exist
        }
        try {
            const legacy = await this.gitlabGet<{ changes?: any[] }>(
                `${basePath}/changes`,
            );
            return Array.isArray(legacy?.changes) ? legacy.changes : [];
        } catch {
            return [];
        }
    }

    private mapMergeRequestSummary(mr: any): GitlabMergeRequestItem {
        return {
            iid: mr.iid,
            title: String(mr.title || '').trim(),
            state: String(mr.state || ''),
            source_branch: String(mr.source_branch || ''),
            target_branch: String(mr.target_branch || ''),
            created_at: mr.created_at ?? null,
            merged_at: mr.merged_at ?? null,
            updated_at: mr.updated_at ?? null,
            web_url: String(mr.web_url || ''),
            author: mr.author
                ? {
                      name: String(mr.author.name || ''),
                      username: String(mr.author.username || ''),
                  }
                : null,
            merged_by: mr.merged_by
                ? {
                      name: String(mr.merged_by.name || ''),
                      username: String(mr.merged_by.username || ''),
                  }
                : null,
        };
    }

    private mapChangedFiles(diffs: any[]): GitlabChangedFile[] {
        if (!Array.isArray(diffs)) return [];
        return diffs
            .map((d): GitlabChangedFile => {
                if (d.new_file) {
                    return { path: d.new_path, status: 'added' };
                }
                if (d.deleted_file) {
                    return { path: d.old_path || d.new_path, status: 'deleted' };
                }
                if (d.renamed_file) {
                    return {
                        path: d.new_path,
                        old_path: d.old_path,
                        status: 'renamed',
                    };
                }
                return { path: d.new_path || d.old_path, status: 'modified' };
            })
            .filter((f) => Boolean(f.path));
    }

    formatReleaseNotes(mr: {
        iid: number;
        title: string;
        source_branch: string;
        target_branch: string;
        web_url: string;
        description: string;
        commits: Array<{ short_id: string; title: string }>;
        changed_files: GitlabChangedFile[];
    }): string {
        const lines: string[] = [];
        lines.push(`Merge Request: !${mr.iid} - ${mr.title}`);
        if (mr.source_branch && mr.target_branch) {
            lines.push(`Branch: ${mr.source_branch} -> ${mr.target_branch}`);
        }
        if (mr.web_url) {
            lines.push(`Link: ${mr.web_url}`);
        }

        if (mr.description) {
            lines.push('');
            lines.push(mr.description);
        }

        if (mr.commits.length > 0) {
            lines.push('');
            lines.push(`Commits (${mr.commits.length}):`);
            mr.commits.slice(0, 20).forEach((c) => {
                lines.push(`- [${c.short_id}] ${c.title}`);
            });
            if (mr.commits.length > 20) {
                lines.push(`- ... and ${mr.commits.length - 20} more commit(s)`);
            }
        }

        if (mr.changed_files.length > 0) {
            lines.push('');
            lines.push(`Changed Files (${mr.changed_files.length}):`);
            const statusPrefix: Record<GitlabChangedFile['status'], string> = {
                added: 'A',
                modified: 'M',
                deleted: 'D',
                renamed: 'R',
            };
            mr.changed_files.slice(0, 30).forEach((f) => {
                const tag = statusPrefix[f.status] || 'M';
                const label =
                    f.status === 'renamed' && f.old_path
                        ? `${f.old_path} -> ${f.path}`
                        : f.path;
                lines.push(`- [${tag}] ${label}`);
            });
            if (mr.changed_files.length > 30) {
                lines.push(
                    `- ... and ${mr.changed_files.length - 30} more file(s)`,
                );
            }
        }

        return lines.join('\n').trim();
    }

    private extractDescriptionSection(
        description: string,
        headingPattern: RegExp,
    ): string | null {
        if (!description) return null;
        const lines = description.split(/\r?\n/);
        let capturing = false;
        const captured: string[] = [];

        for (const rawLine of lines) {
            const trimmed = rawLine.trim();
            const headingMatch = trimmed.match(/^#{1,6}\s+(.+)$/);
            if (headingMatch) {
                if (capturing) break;
                if (headingPattern.test(headingMatch[1].trim())) {
                    capturing = true;
                    continue;
                }
            } else if (capturing) {
                captured.push(rawLine);
            }
        }

        const result = captured.join('\n').trim();
        return result || null;
    }

    formatBeforeRelease(mr: {
        iid: number;
        source_branch: string;
        target_branch: string;
        description: string;
        changed_files: GitlabChangedFile[];
    }): string {
        const fromDesc = this.extractDescriptionSection(
            mr.description,
            /^(before\s+release|pre[\s-]?release|ขั้นตอนก่อน\s*release)/i,
        );
        if (fromDesc) return fromDesc;

        const paths = mr.changed_files.map((f) => f.path.toLowerCase());
        const hasMigrationOrSql = paths.some((p) =>
            /(migration|\.sql$|schema|entity\.ts$)/.test(p),
        );
        const hasDepsChange = paths.some((p) =>
            /(package\.json|package-lock\.json|pnpm-lock\.yaml|composer\.json)$/.test(
                p,
            ),
        );
        const hasEnvOrConfig = paths.some((p) =>
            /(\.env|config\/|config\.)/.test(p),
        );

        const steps: string[] = [
            `ตรวจสอบและ Review โค้ดใน GitLab MR !${mr.iid} (${mr.source_branch} -> ${mr.target_branch}) ให้เรียบร้อย`,
            `สำรองข้อมูล (Backup) Source code ปัจจุบันบน Production${hasMigrationOrSql ? ' และ Backup Database' : ''} ก่อนดำเนินการ Release`,
        ];

        if (hasEnvOrConfig) {
            steps.push('ตรวจสอบและเตรียมไฟล์ Config / .env สำหรับ Production');
        }
        if (hasDepsChange) {
            steps.push(
                'เตรียมติดตั้ง/อัปเดต dependencies (npm/composer) และ build asset สำหรับ Production',
            );
        }
        if (hasMigrationOrSql) {
            steps.push(
                'ตรวจสอบ SQL / Database Migration ที่เกี่ยวข้องก่อนนำขึ้น Production',
            );
        }

        steps.push(
            `ตรวจสอบความพร้อมของไฟล์ที่เปลี่ยนแปลง (${mr.changed_files.length} ไฟล์) และแจ้งผู้ใช้งานที่เกี่ยวข้องล่วงหน้าก่อน Release`,
        );

        return steps.map((s, i) => `${i + 1}. ${s}`).join('\n');
    }

    formatAfterRelease(mr: {
        iid: number;
        title: string;
        target_branch: string;
        description: string;
    }): string {
        const fromDesc = this.extractDescriptionSection(
            mr.description,
            /^(after\s+release|post[\s-]?release|smoke\s+test|ขั้นตอนหลัง\s*release)/i,
        );
        if (fromDesc) return fromDesc;

        const steps = [
            `ทดสอบ Smoke Test การทำงานหลักบน Production ตามขอบเขตของ MR !${mr.iid} (${mr.title})`,
            'ตรวจสอบ Application Log / API Error Log หลังนำระบบขึ้น Production',
            'แจ้งผู้ใช้งานว่าดำเนินการ Release เรียบร้อยและพร้อมใช้งาน',
            `แผน Rollback: หากพบปัญหา ให้ Revert MR !${mr.iid} หรือ Rollback กลับไปยังเวอร์ชันก่อนหน้าบน branch ${mr.target_branch || 'production'}`,
        ];

        return steps.map((s, i) => `${i + 1}. ${s}`).join('\n');
    }
}
