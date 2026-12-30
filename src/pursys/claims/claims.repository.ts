import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, In } from 'typeorm';
import { BaseRepository } from 'src/common/repositories/base-repository';
import {
    OPEN_QC_CLAIM_STATUSES,
    QcClaimSlip,
    QcClaimStatus,
} from 'src/common/Entities/pursys/table/QC_CLAIM_SLIPS.entity';
import { QcClaimSlipItem } from 'src/common/Entities/pursys/table/QC_CLAIM_SLIP_ITEMS.entity';

export interface ClaimSearchFilter {
    status?: string;
    poNo?: string;
    ordId?: number;
    deptCode?: string;
    keyword?: string;
    page?: number;
    limit?: number;
}

@Injectable()
export class ClaimsRepository extends BaseRepository {
    constructor(@InjectDataSource('mitsuConnection') ds: DataSource) {
        super(ds);
    }

    findById(id: number): Promise<QcClaimSlip | null> {
        return this.getRepository(QcClaimSlip).findOne({
            where: { ID: id },
            relations: { items: true },
        });
    }

    findBySclNo(sclNo: string): Promise<QcClaimSlip | null> {
        return this.getRepository(QcClaimSlip).findOne({
            where: { SCL_NO: sclNo },
            relations: { items: true },
        });
    }

    findByWfFormKey(wfFormKey: string): Promise<QcClaimSlip | null> {
        return this.getRepository(QcClaimSlip).findOne({
            where: { WF_FORM_KEY: wfFormKey },
            relations: { items: true },
        });
    }

    findByMainCsId(mainCsId: number): Promise<QcClaimSlip | null> {
        return this.getRepository(QcClaimSlip).findOne({
            where: { MAIN_CSID: mainCsId },
            relations: { items: true },
        });
    }

    findByOrdId(ordId: number): Promise<QcClaimSlip[]> {
        return this.getRepository(QcClaimSlip).find({
            where: { ORD_ID: ordId },
            relations: { items: true },
            order: { CREATED_AT: 'DESC', ID: 'DESC' },
        });
    }

    findOpenByOrdId(ordId: number): Promise<QcClaimSlip[]> {
        return this.getRepository(QcClaimSlip).find({
            where: {
                ORD_ID: ordId,
                STATUS: In(OPEN_QC_CLAIM_STATUSES),
            },
            relations: { items: true },
            order: { ID: 'ASC' },
        });
    }

    findWaitingReplacementByOrdId(ordId: number): Promise<QcClaimSlip[]> {
        return this.getRepository(QcClaimSlip).find({
            where: {
                ORD_ID: ordId,
                STATUS: QcClaimStatus.WAITING_REPLACEMENT,
            },
            relations: { items: true },
            order: { ID: 'ASC' },
        });
    }

    async getOpenRejectSummaryByOrdId(ordId: number): Promise<{
        openRejectByLine: Map<number, number>;
        hasOpenClaims: boolean;
        openClaims: QcClaimSlip[];
    }> {
        const openClaims = await this.findOpenByOrdId(ordId);
        const openRejectByLine = new Map<number, number>();

        for (const claim of openClaims) {
            for (const item of claim.items || []) {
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

    async countOpenClaims(deptCode?: string): Promise<number> {
        const qb = this.getRepository(QcClaimSlip)
            .createQueryBuilder('c')
            .where('c.STATUS IN (:...statuses)', {
                statuses: OPEN_QC_CLAIM_STATUSES,
            });
        if (deptCode) {
            qb.andWhere('c.DEPT_CODE = :deptCode', { deptCode });
        }
        return qb.getCount();
    }

    async saveClaimSlip(data: Partial<QcClaimSlip>): Promise<QcClaimSlip> {
        const repo = this.getRepository(QcClaimSlip);
        const entity = repo.create(data);
        return repo.save(entity);
    }

    async replaceItems(
        claimSlipId: number,
        items: Partial<QcClaimSlipItem>[],
    ): Promise<QcClaimSlipItem[]> {
        const itemRepo = this.getRepository(QcClaimSlipItem);
        await itemRepo.delete({ CLAIM_SLIP_ID: claimSlipId });
        if (!items.length) return [];
        return itemRepo.save(
            items.map((item) =>
                itemRepo.create({
                    ...item,
                    CLAIM_SLIP_ID: claimSlipId,
                }),
            ),
        );
    }

    async search(filter: ClaimSearchFilter = {}) {
        const page = Math.max(1, Number(filter.page) || 1);
        const limit = Math.min(200, Math.max(1, Number(filter.limit) || 50));

        const qb = this.getRepository(QcClaimSlip)
            .createQueryBuilder('c')
            .leftJoinAndSelect('c.items', 'items')
            .orderBy('c.CREATED_AT', 'DESC')
            .addOrderBy('c.ID', 'DESC');

        if (filter.status) {
            qb.andWhere('c.STATUS = :status', { status: filter.status });
        }
        if (filter.poNo) {
            qb.andWhere('c.PO_NO = :poNo', { poNo: filter.poNo });
        }
        if (filter.ordId) {
            qb.andWhere('c.ORD_ID = :ordId', { ordId: Number(filter.ordId) });
        }
        if (filter.deptCode) {
            qb.andWhere('c.DEPT_CODE = :deptCode', {
                deptCode: filter.deptCode,
            });
        }
        if (filter.keyword && filter.keyword.trim()) {
            const kw = `%${filter.keyword.trim().toUpperCase()}%`;
            qb.andWhere(
                '(UPPER(c.SCL_NO) LIKE :kw OR UPPER(c.PO_NO) LIKE :kw OR UPPER(c.VENDOR_CODE) LIKE :kw OR UPPER(c.MAIN_CSNUM) LIKE :kw)',
                { kw },
            );
        }

        const [data, total] = await qb
            .skip((page - 1) * limit)
            .take(limit)
            .getManyAndCount();

        return {
            data,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit) || 1,
            },
        };
    }
}
