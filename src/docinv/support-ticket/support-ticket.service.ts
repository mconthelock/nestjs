import {
    BadRequestException,
    ConflictException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import {
    SUPPORT_TICKET,
    SupportStatus,
} from 'src/common/Entities/docinv/table/SUPPORT_TICKET.entity';
import { SUPPORT_ISSUE_KB } from 'src/common/Entities/docinv/table/SUPPORT_ISSUE_KB.entity';
import {
    CreateSupportIssueKbDto,
    CreateSupportTicketDto,
    SearchSupportIssueKbDto,
    SearchSupportTicketDto,
    UpdateSupportIssueKbDto,
    UpdateSupportTicketDto,
} from './dto/support-ticket.dto';
import { SupportTicketRepository } from './support-ticket.repository';

function round2(val: number): number {
    return Math.round((Number(val) || 0) * 100) / 100;
}

export function normalizeTags(raw?: string | null): string | null {
    if (!raw) return null;
    const seen = new Set<string>();
    const list: string[] = [];
    for (const part of String(raw).split(',')) {
        const cleaned = part.trim().replace(/^#+/, '').trim();
        if (!cleaned) continue;
        const key = cleaned.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        list.push(cleaned);
    }
    return list.length ? list.join(', ') : null;
}

export function parseDateOnly(val?: string | Date | null): Date | null {
    if (val == null || val === '') return null;
    if (val instanceof Date) {
        if (Number.isNaN(val.getTime())) return null;
        return new Date(val.getFullYear(), val.getMonth(), val.getDate());
    }
    const raw = String(val).trim();
    const ymd = /^(\d{4})-(\d{2})-(\d{2})/.exec(raw);
    if (ymd) {
        return new Date(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3]));
    }
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) {
        throw new BadRequestException(`Invalid date value: ${val}`);
    }
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function resolveFiscalYearDateRange(fiscalYear: number): {
    dateFrom: Date;
    dateTo: Date;
} {
    const fy = Number(fiscalYear);
    if (!Number.isInteger(fy) || fy < 2000 || fy > 2100) {
        throw new BadRequestException(`Invalid FISCAL_YEAR: ${fiscalYear}`);
    }
    return {
        dateFrom: new Date(fy, 3, 1), // Apr 1
        dateTo: new Date(fy + 1, 2, 31), // Mar 31
    };
}

@Injectable()
export class SupportTicketService {
    constructor(private readonly repo: SupportTicketRepository) {}

    private resolveSearchRange(query: SearchSupportTicketDto = {}) {
        let dateFrom = parseDateOnly(query.DATE_FROM);
        let dateTo = parseDateOnly(query.DATE_TO);
        if (!dateFrom && !dateTo && query.FISCAL_YEAR != null) {
            const fyRange = resolveFiscalYearDateRange(query.FISCAL_YEAR);
            dateFrom = fyRange.dateFrom;
            dateTo = fyRange.dateTo;
        }
        return { dateFrom, dateTo };
    }

    private async generateTicketCode(receivedDate: Date): Promise<string> {
        const year = receivedDate.getFullYear();
        const prefix = `SUP-${year}-`;
        const latest = await this.repo.findLatestCodeByPrefix(prefix);
        let nextSeq = 1;
        if (latest) {
            const m = /-(\d+)$/.exec(latest.trim());
            if (m) nextSeq = Number(m[1]) + 1;
        }
        return `${prefix}${String(nextSeq).padStart(4, '0')}`;
    }

    async listTickets(query: SearchSupportTicketDto = {}) {
        const range = this.resolveSearchRange(query);
        return this.repo.findTickets(query, range);
    }

    async getSummary(query: SearchSupportTicketDto = {}) {
        const tickets = await this.listTickets(query);
        const byChannel: Record<string, number> = {
            PHONE: 0,
            EMAIL: 0,
            WALK_IN: 0,
            CHAT: 0,
        };
        const byStatus: Record<string, number> = {
            OPEN: 0,
            IN_PROGRESS: 0,
            PENDING_USER: 0,
            CLOSED: 0,
            ESCALATED: 0,
        };
        const byCategory: Record<string, number> = {};
        let totalHours = 0;

        for (const t of tickets) {
            const ch = String(t.CHANNEL || 'PHONE').toUpperCase();
            byChannel[ch] = (byChannel[ch] || 0) + 1;

            const st = String(t.STATUS || 'CLOSED').toUpperCase();
            byStatus[st] = (byStatus[st] || 0) + 1;

            const cat = String(t.CATEGORY || 'OTHER').toUpperCase();
            byCategory[cat] = (byCategory[cat] || 0) + 1;

            totalHours += Number(t.ACTUAL_HOURS) || 0;
        }

        const openCount =
            (byStatus.OPEN || 0) +
            (byStatus.IN_PROGRESS || 0) +
            (byStatus.PENDING_USER || 0);
        const closedCount = (byStatus.CLOSED || 0) + (byStatus.ESCALATED || 0);

        return {
            total: tickets.length,
            openCount,
            closedCount,
            totalHours: round2(totalHours),
            byChannel,
            byStatus,
            byCategory,
        };
    }

    async getTicket(ticketId: number) {
        const ticket = await this.repo.findById(ticketId);
        if (!ticket) {
            throw new NotFoundException(`Support ticket #${ticketId} not found`);
        }
        return ticket;
    }

    async createTicket(dto: CreateSupportTicketDto) {
        const subject = dto.SUBJECT?.trim();
        if (!subject) {
            throw new BadRequestException('SUBJECT is required');
        }
        const supportPic = dto.SUPPORT_PIC?.trim();
        if (!supportPic) {
            throw new BadRequestException('SUPPORT_PIC is required');
        }

        const today = new Date();
        const receivedDate =
            parseDateOnly(dto.RECEIVED_DATE) ??
            new Date(today.getFullYear(), today.getMonth(), today.getDate());

        const status: SupportStatus = dto.STATUS ?? 'CLOSED';
        let resolvedDate = parseDateOnly(dto.RESOLVED_DATE);
        if (!resolvedDate && (status === 'CLOSED' || status === 'ESCALATED')) {
            resolvedDate = receivedDate;
        }
        if (resolvedDate && resolvedDate.getTime() < receivedDate.getTime()) {
            throw new BadRequestException(
                'RESOLVED_DATE cannot be earlier than RECEIVED_DATE',
            );
        }

        let code = dto.TICKET_CODE?.trim().toUpperCase();
        if (code) {
            const existing = await this.repo.findByCode(code);
            if (existing) {
                throw new ConflictException(
                    `Ticket code "${code}" already exists`,
                );
            }
        } else {
            code = await this.generateTicketCode(receivedDate);
        }

        const actor = dto.CREATED_BY?.trim() || supportPic || 'SYSTEM';
        const entity: Partial<SUPPORT_TICKET> = {
            TICKET_CODE: code,
            CHANNEL: dto.CHANNEL ?? 'PHONE',
            CATEGORY: dto.CATEGORY?.trim().toUpperCase() || 'SOFTWARE',
            PRIORITY: dto.PRIORITY ?? 'NORMAL',
            STATUS: status,
            SUBJECT: subject,
            DESCRIPTION: dto.DESCRIPTION?.trim() || null,
            REQUESTER_EMPNO: dto.REQUESTER_EMPNO?.trim() || null,
            REQUESTER_NAME: dto.REQUESTER_NAME?.trim() || null,
            REQUESTER_DEPT: dto.REQUESTER_DEPT?.trim() || null,
            REQUESTER_EXT: dto.REQUESTER_EXT?.trim() || null,
            SYSTEM_NAME: dto.SYSTEM_NAME?.trim() || null,
            PC_NAME: dto.PC_NAME?.trim() || null,
            SUPPORT_PIC: supportPic,
            SUPPORT_PIC_NAME: dto.SUPPORT_PIC_NAME?.trim() || null,
            SEC_CODE: dto.SEC_CODE?.trim().toUpperCase() || null,
            RECEIVED_DATE: receivedDate,
            RESOLVED_DATE: resolvedDate,
            ACTUAL_HOURS: round2(dto.ACTUAL_HOURS ?? 0.25),
            ROOT_CAUSE: dto.ROOT_CAUSE?.trim() || null,
            ACTION_TAKEN: dto.ACTION_TAKEN?.trim() || null,
            REF_FORM_NO: dto.REF_FORM_NO?.trim() || null,
            CREATED_BY: actor,
            UPDATED_BY: actor,
        };

        return this.repo.saveTicket(entity);
    }

    async updateTicket(ticketId: number, dto: UpdateSupportTicketDto) {
        const existing = await this.getTicket(ticketId);

        if (dto.TICKET_CODE !== undefined) {
            const nextCode = dto.TICKET_CODE.trim().toUpperCase();
            if (!nextCode) {
                throw new BadRequestException('TICKET_CODE cannot be empty');
            }
            if (nextCode !== existing.TICKET_CODE.trim().toUpperCase()) {
                const dup = await this.repo.findByCode(nextCode);
                if (dup && dup.TICKET_ID !== ticketId) {
                    throw new ConflictException(
                        `Ticket code "${nextCode}" already exists`,
                    );
                }
            }
            existing.TICKET_CODE = nextCode;
        }

        if (dto.CHANNEL !== undefined) existing.CHANNEL = dto.CHANNEL;
        if (dto.CATEGORY !== undefined) {
            existing.CATEGORY =
                dto.CATEGORY.trim().toUpperCase() || 'SOFTWARE';
        }
        if (dto.PRIORITY !== undefined) existing.PRIORITY = dto.PRIORITY;
        if (dto.STATUS !== undefined) existing.STATUS = dto.STATUS;

        if (dto.SUBJECT !== undefined) {
            const subject = dto.SUBJECT.trim();
            if (!subject) {
                throw new BadRequestException('SUBJECT cannot be empty');
            }
            existing.SUBJECT = subject;
        }
        if (dto.DESCRIPTION !== undefined) {
            existing.DESCRIPTION = dto.DESCRIPTION?.trim() || null;
        }
        if (dto.REQUESTER_EMPNO !== undefined) {
            existing.REQUESTER_EMPNO = dto.REQUESTER_EMPNO?.trim() || null;
        }
        if (dto.REQUESTER_NAME !== undefined) {
            existing.REQUESTER_NAME = dto.REQUESTER_NAME?.trim() || null;
        }
        if (dto.REQUESTER_DEPT !== undefined) {
            existing.REQUESTER_DEPT = dto.REQUESTER_DEPT?.trim() || null;
        }
        if (dto.REQUESTER_EXT !== undefined) {
            existing.REQUESTER_EXT = dto.REQUESTER_EXT?.trim() || null;
        }
        if (dto.SYSTEM_NAME !== undefined) {
            existing.SYSTEM_NAME = dto.SYSTEM_NAME?.trim() || null;
        }
        if (dto.PC_NAME !== undefined) {
            existing.PC_NAME = dto.PC_NAME?.trim() || null;
        }
        if (dto.SUPPORT_PIC !== undefined) {
            const pic = dto.SUPPORT_PIC.trim();
            if (!pic) {
                throw new BadRequestException('SUPPORT_PIC cannot be empty');
            }
            existing.SUPPORT_PIC = pic;
        }
        if (dto.SUPPORT_PIC_NAME !== undefined) {
            existing.SUPPORT_PIC_NAME = dto.SUPPORT_PIC_NAME?.trim() || null;
        }
        if (dto.SEC_CODE !== undefined) {
            existing.SEC_CODE = dto.SEC_CODE?.trim().toUpperCase() || null;
        }

        const nextReceived =
            dto.RECEIVED_DATE !== undefined
                ? parseDateOnly(dto.RECEIVED_DATE)
                : parseDateOnly(existing.RECEIVED_DATE);
        if (!nextReceived) {
            throw new BadRequestException('RECEIVED_DATE is required');
        }
        existing.RECEIVED_DATE = nextReceived;

        let nextResolved =
            dto.RESOLVED_DATE !== undefined
                ? parseDateOnly(dto.RESOLVED_DATE)
                : parseDateOnly(existing.RESOLVED_DATE);

        if (
            !nextResolved &&
            (existing.STATUS === 'CLOSED' || existing.STATUS === 'ESCALATED')
        ) {
            nextResolved = nextReceived;
        }
        if (nextResolved && nextResolved.getTime() < nextReceived.getTime()) {
            throw new BadRequestException(
                'RESOLVED_DATE cannot be earlier than RECEIVED_DATE',
            );
        }
        existing.RESOLVED_DATE = nextResolved;

        if (dto.ACTUAL_HOURS !== undefined) {
            existing.ACTUAL_HOURS = round2(dto.ACTUAL_HOURS);
        }
        if (dto.ROOT_CAUSE !== undefined) {
            existing.ROOT_CAUSE = dto.ROOT_CAUSE?.trim() || null;
        }
        if (dto.ACTION_TAKEN !== undefined) {
            existing.ACTION_TAKEN = dto.ACTION_TAKEN?.trim() || null;
        }
        if (dto.REF_FORM_NO !== undefined) {
            existing.REF_FORM_NO = dto.REF_FORM_NO?.trim() || null;
        }

        existing.UPDATED_BY = dto.UPDATED_BY?.trim() || existing.UPDATED_BY || 'SYSTEM';
        return this.repo.saveTicket(existing);
    }

    async deleteTicket(ticketId: number) {
        await this.getTicket(ticketId);
        await this.repo.deleteTicket(ticketId);
        return { deleted: true, TICKET_ID: ticketId };
    }

    // ------------------------------------------------------------------------
    // Common Issue Knowledge Base (KB)
    // ------------------------------------------------------------------------

    async listKbIssues(query: SearchSupportIssueKbDto = {}) {
        return this.repo.findKbIssues(query);
    }

    async getKbIssue(issueId: number) {
        const issue = await this.repo.findKbById(issueId);
        if (!issue) {
            throw new NotFoundException(`Common issue #${issueId} not found`);
        }
        return issue;
    }

    async createKbIssue(dto: CreateSupportIssueKbDto) {
        const title = dto.TITLE?.trim();
        if (!title) {
            throw new BadRequestException('TITLE is required');
        }
        const actor = dto.CREATED_BY?.trim() || 'SYSTEM';
        const entity: Partial<SUPPORT_ISSUE_KB> = {
            TITLE: title,
            CATEGORY: dto.CATEGORY?.trim().toUpperCase() || 'SOFTWARE',
            TAGS: normalizeTags(dto.TAGS),
            SYSTEM_NAME: dto.SYSTEM_NAME?.trim() || null,
            DEFAULT_HOURS: round2(dto.DEFAULT_HOURS ?? 0.25),
            ROOT_CAUSE: dto.ROOT_CAUSE?.trim() || null,
            ACTION_TAKEN: dto.ACTION_TAKEN?.trim() || null,
            USE_COUNT: 0,
            IS_ACTIVE: 1,
            CREATED_BY: actor,
            UPDATED_BY: actor,
        };
        return this.repo.saveKbIssue(entity);
    }

    async updateKbIssue(issueId: number, dto: UpdateSupportIssueKbDto) {
        const existing = await this.getKbIssue(issueId);

        if (dto.TITLE !== undefined) {
            const title = dto.TITLE.trim();
            if (!title) {
                throw new BadRequestException('TITLE cannot be empty');
            }
            existing.TITLE = title;
        }
        if (dto.CATEGORY !== undefined) {
            existing.CATEGORY =
                dto.CATEGORY.trim().toUpperCase() || 'SOFTWARE';
        }
        if (dto.TAGS !== undefined) {
            existing.TAGS = normalizeTags(dto.TAGS);
        }
        if (dto.SYSTEM_NAME !== undefined) {
            existing.SYSTEM_NAME = dto.SYSTEM_NAME?.trim() || null;
        }
        if (dto.DEFAULT_HOURS !== undefined) {
            existing.DEFAULT_HOURS = round2(dto.DEFAULT_HOURS);
        }
        if (dto.ROOT_CAUSE !== undefined) {
            existing.ROOT_CAUSE = dto.ROOT_CAUSE?.trim() || null;
        }
        if (dto.ACTION_TAKEN !== undefined) {
            existing.ACTION_TAKEN = dto.ACTION_TAKEN?.trim() || null;
        }
        existing.UPDATED_BY =
            dto.UPDATED_BY?.trim() || existing.UPDATED_BY || 'SYSTEM';

        return this.repo.saveKbIssue(existing);
    }

    async recordKbUse(issueId: number) {
        const existing = await this.getKbIssue(issueId);
        existing.USE_COUNT = (Number(existing.USE_COUNT) || 0) + 1;
        return this.repo.saveKbIssue(existing);
    }

    async deleteKbIssue(issueId: number) {
        await this.getKbIssue(issueId);
        await this.repo.deleteKbIssue(issueId);
        return { deleted: true, ISSUE_ID: issueId };
    }
}
