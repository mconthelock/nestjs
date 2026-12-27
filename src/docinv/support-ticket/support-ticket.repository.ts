import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { Brackets, DataSource } from 'typeorm';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { SUPPORT_TICKET } from 'src/common/Entities/docinv/table/SUPPORT_TICKET.entity';
import { SUPPORT_ISSUE_KB } from 'src/common/Entities/docinv/table/SUPPORT_ISSUE_KB.entity';
import {
    SearchSupportIssueKbDto,
    SearchSupportTicketDto,
} from './dto/support-ticket.dto';

export interface SupportTicketFilterRange {
    dateFrom?: Date | null;
    dateTo?: Date | null;
}

@Injectable()
export class SupportTicketRepository extends BaseRepository {
    constructor(@InjectDataSource('mitsuConnection') ds: DataSource) {
        super(ds);
    }

    async findTickets(
        q: SearchSupportTicketDto = {},
        range: SupportTicketFilterRange = {},
    ) {
        const qb = this.getRepository(SUPPORT_TICKET)
            .createQueryBuilder('t')
            .orderBy('t.RECEIVED_DATE', 'DESC')
            .addOrderBy('t.TICKET_ID', 'DESC');

        if (range.dateFrom) {
            qb.andWhere('t.RECEIVED_DATE >= :dateFrom', {
                dateFrom: range.dateFrom,
            });
        }
        if (range.dateTo) {
            qb.andWhere('t.RECEIVED_DATE <= :dateTo', {
                dateTo: range.dateTo,
            });
        }
        if (q.CHANNEL?.trim()) {
            qb.andWhere('UPPER(TRIM(t.CHANNEL)) = :channel', {
                channel: q.CHANNEL.trim().toUpperCase(),
            });
        }
        if (q.CATEGORY?.trim()) {
            qb.andWhere('UPPER(TRIM(t.CATEGORY)) = :category', {
                category: q.CATEGORY.trim().toUpperCase(),
            });
        }
        if (q.PRIORITY?.trim()) {
            qb.andWhere('UPPER(TRIM(t.PRIORITY)) = :priority', {
                priority: q.PRIORITY.trim().toUpperCase(),
            });
        }
        if (q.STATUS?.trim()) {
            qb.andWhere('UPPER(TRIM(t.STATUS)) = :status', {
                status: q.STATUS.trim().toUpperCase(),
            });
        }
        if (q.SEC_CODE?.trim()) {
            qb.andWhere('UPPER(TRIM(t.SEC_CODE)) = :sec', {
                sec: q.SEC_CODE.trim().toUpperCase(),
            });
        }
        if (q.SUPPORT_PIC?.trim()) {
            qb.andWhere('TRIM(t.SUPPORT_PIC) = :pic', {
                pic: q.SUPPORT_PIC.trim(),
            });
        }
        if (q.SEARCH?.trim()) {
            const kw = `%${q.SEARCH.trim().toLowerCase()}%`;
            qb.andWhere(
                new Brackets((sub) => {
                    sub.where('LOWER(t.TICKET_CODE) LIKE :kw', { kw })
                        .orWhere('LOWER(t.SUBJECT) LIKE :kw', { kw })
                        .orWhere('LOWER(t.DESCRIPTION) LIKE :kw', { kw })
                        .orWhere('LOWER(t.REQUESTER_EMPNO) LIKE :kw', { kw })
                        .orWhere('LOWER(t.REQUESTER_NAME) LIKE :kw', { kw })
                        .orWhere('LOWER(t.REQUESTER_DEPT) LIKE :kw', { kw })
                        .orWhere('LOWER(t.SYSTEM_NAME) LIKE :kw', { kw })
                        .orWhere('LOWER(t.PC_NAME) LIKE :kw', { kw })
                        .orWhere('LOWER(t.SUPPORT_PIC) LIKE :kw', { kw })
                        .orWhere('LOWER(t.SUPPORT_PIC_NAME) LIKE :kw', { kw })
                        .orWhere('LOWER(t.REF_FORM_NO) LIKE :kw', { kw });
                }),
            );
        }

        return qb.getMany();
    }

    async findById(ticketId: number) {
        return this.getRepository(SUPPORT_TICKET).findOne({
            where: { TICKET_ID: ticketId },
        });
    }

    async findByCode(ticketCode: string) {
        return this.getRepository(SUPPORT_TICKET)
            .createQueryBuilder('t')
            .where('UPPER(TRIM(t.TICKET_CODE)) = :code', {
                code: ticketCode.trim().toUpperCase(),
            })
            .getOne();
    }

    async findLatestCodeByPrefix(prefix: string): Promise<string | null> {
        const row = await this.getRepository(SUPPORT_TICKET)
            .createQueryBuilder('t')
            .select('t.TICKET_CODE', 'TICKET_CODE')
            .where('UPPER(TRIM(t.TICKET_CODE)) LIKE :prefix', {
                prefix: `${prefix.toUpperCase()}%`,
            })
            .orderBy('t.TICKET_CODE', 'DESC')
            .getRawOne();
        return row?.TICKET_CODE ?? null;
    }

    async saveTicket(data: Partial<SUPPORT_TICKET>) {
        const repo = this.getRepository(SUPPORT_TICKET);
        return repo.save(repo.create(data));
    }

    async deleteTicket(ticketId: number) {
        return this.getRepository(SUPPORT_TICKET).delete({
            TICKET_ID: ticketId,
        });
    }

    // ------------------------------------------------------------------------
    // SUPPORT_ISSUE_KB (Common Issues / FAQ)
    // ------------------------------------------------------------------------

    async findKbIssues(q: SearchSupportIssueKbDto = {}) {
        const qb = this.getRepository(SUPPORT_ISSUE_KB)
            .createQueryBuilder('kb')
            .where('kb.IS_ACTIVE = 1')
            .orderBy('kb.USE_COUNT', 'DESC')
            .addOrderBy('kb.ISSUE_ID', 'DESC');

        if (q.CATEGORY?.trim()) {
            qb.andWhere('UPPER(TRIM(kb.CATEGORY)) = :category', {
                category: q.CATEGORY.trim().toUpperCase(),
            });
        }

        if (q.TAG?.trim()) {
            const tags = q.TAG.split(',')
                .map((t) => t.trim().toLowerCase())
                .filter(Boolean);
            tags.forEach((tag, idx) => {
                qb.andWhere(`LOWER(kb.TAGS) LIKE :tag${idx}`, {
                    [`tag${idx}`]: `%${tag}%`,
                });
            });
        }

        if (q.SEARCH?.trim()) {
            const kw = `%${q.SEARCH.trim().toLowerCase()}%`;
            qb.andWhere(
                new Brackets((sub) => {
                    sub.where('LOWER(kb.TITLE) LIKE :kw', { kw })
                        .orWhere('LOWER(kb.TAGS) LIKE :kw', { kw })
                        .orWhere('LOWER(kb.SYSTEM_NAME) LIKE :kw', { kw })
                        .orWhere('LOWER(kb.ROOT_CAUSE) LIKE :kw', { kw })
                        .orWhere('LOWER(kb.ACTION_TAKEN) LIKE :kw', { kw });
                }),
            );
        }

        return qb.getMany();
    }

    async findKbById(issueId: number) {
        return this.getRepository(SUPPORT_ISSUE_KB).findOne({
            where: { ISSUE_ID: issueId },
        });
    }

    async saveKbIssue(data: Partial<SUPPORT_ISSUE_KB>) {
        const repo = this.getRepository(SUPPORT_ISSUE_KB);
        return repo.save(repo.create(data));
    }

    async deleteKbIssue(issueId: number) {
        return this.getRepository(SUPPORT_ISSUE_KB).delete({
            ISSUE_ID: issueId,
        });
    }
}
