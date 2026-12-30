import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { BaseRepository } from 'src/common/repositories/base-repository';
import {
    BudgetRefDocType,
    BudgetTransaction,
} from 'src/common/Entities/pursys/table/BUDGET_TRANSACTIONS.entity';
import { PurDebitNote } from 'src/common/Entities/pursys/table/PUR_DEBIT_NOTES.entity';
import { PurDebitNoteItem } from 'src/common/Entities/pursys/table/PUR_DEBIT_NOTE_ITEMS.entity';
import {
    QcClaimSlip,
    QcClaimStatus,
} from 'src/common/Entities/pursys/table/QC_CLAIM_SLIPS.entity';
import { QcClaimSlipItem } from 'src/common/Entities/pursys/table/QC_CLAIM_SLIP_ITEMS.entity';

export interface DebitNoteSearchFilter {
    status?: string;
    poNo?: string;
    sclNo?: string;
    ordId?: number;
    keyword?: string;
    page?: number;
    limit?: number;
}

@Injectable()
export class DebitNotesRepository extends BaseRepository {
    constructor(@InjectDataSource('mitsuConnection') ds: DataSource) {
        super(ds);
    }

    findById(id: number): Promise<PurDebitNote | null> {
        return this.getRepository(PurDebitNote).findOne({
            where: { ID: id },
            relations: { items: true },
        });
    }

    findByDbnNo(dbnNo: string): Promise<PurDebitNote | null> {
        return this.getRepository(PurDebitNote).findOne({
            where: { DBN_NO: dbnNo },
            relations: { items: true },
        });
    }

    findByWfFormKey(wfFormKey: string): Promise<PurDebitNote | null> {
        return this.getRepository(PurDebitNote).findOne({
            where: { WF_FORM_KEY: wfFormKey },
            relations: { items: true },
        });
    }

    findByOrdId(ordId: number): Promise<PurDebitNote[]> {
        return this.getRepository(PurDebitNote).find({
            where: { ORD_ID: ordId },
            relations: { items: true },
            order: { CREATED_AT: 'DESC', ID: 'DESC' },
        });
    }

    findByClaimSlipId(claimSlipId: number): Promise<PurDebitNote[]> {
        return this.getRepository(PurDebitNote).find({
            where: { CLAIM_SLIP_ID: claimSlipId },
            relations: { items: true },
            order: { CREATED_AT: 'DESC', ID: 'DESC' },
        });
    }

    findBySclNo(sclNo: string): Promise<PurDebitNote[]> {
        return this.getRepository(PurDebitNote).find({
            where: { SCL_NO: sclNo },
            relations: { items: true },
            order: { CREATED_AT: 'DESC', ID: 'DESC' },
        });
    }

    async saveDebitNote(data: Partial<PurDebitNote>): Promise<PurDebitNote> {
        const repo = this.getRepository(PurDebitNote);
        const entity = repo.create(data);
        return repo.save(entity);
    }

    async replaceItems(
        debitNoteId: number,
        items: Partial<PurDebitNoteItem>[],
    ): Promise<PurDebitNoteItem[]> {
        const itemRepo = this.getRepository(PurDebitNoteItem);
        await itemRepo.delete({ DEBIT_NOTE_ID: debitNoteId });
        if (!items.length) return [];
        return itemRepo.save(
            items.map((item) =>
                itemRepo.create({
                    ...item,
                    DEBIT_NOTE_ID: debitNoteId,
                }),
            ),
        );
    }

    /**
     * ปิดสถานะ QC_CLAIM_SLIPS เป็น CLOSED_BY_DEBIT_NOTE และอัปเดต DEBIT_NOTE_QTY บนแต่ละ QC_CLAIM_SLIP_ITEMS
     */
    async closeClaimSlipByDebitNote(
        claimSlipId: number,
        dbnItems: PurDebitNoteItem[],
        closedAt: Date,
    ): Promise<QcClaimSlip | null> {
        const claimRepo = this.getRepository(QcClaimSlip);
        const claimItemRepo = this.getRepository(QcClaimSlipItem);

        const claim = await claimRepo.findOne({
            where: { ID: claimSlipId },
            relations: { items: true },
        });
        if (!claim) return null;

        if (claim.STATUS === QcClaimStatus.CLOSED_BY_DEBIT_NOTE) {
            return claim;
        }

        for (const dbnItem of dbnItems) {
            const matchedClaimItem =
                (dbnItem.CLAIM_SLIP_ITEM_ID
                    ? claim.items?.find(
                          (ci) => ci.ID === dbnItem.CLAIM_SLIP_ITEM_ID,
                      )
                    : undefined) ??
                claim.items?.find((ci) => ci.ORDD_ID === dbnItem.ORDD_ID);

            if (matchedClaimItem) {
                const nextDbnQty = Number(
                    (
                        Number(matchedClaimItem.DEBIT_NOTE_QTY || 0) +
                        Number(dbnItem.DBN_QTY || 0)
                    ).toFixed(4),
                );
                matchedClaimItem.DEBIT_NOTE_QTY = Math.min(
                    Number(matchedClaimItem.REJECT_QTY || 0),
                    nextDbnQty,
                );
                await claimItemRepo.save(matchedClaimItem);
            }
        }

        claim.STATUS = QcClaimStatus.CLOSED_BY_DEBIT_NOTE;
        claim.RESOLUTION_TYPE = 'DEBIT_NOTE';
        claim.CLOSED_AT = closedAt;
        return claimRepo.save(claim);
    }

    /**
     * ปรับลดยอด BUDGET_TRANSACTIONS สำหรับ Indirect PO ที่มีรายการผูกงบประมาณอยู่ (Idempotent ด้วย DBN_NO)
     */
    async adjustIndirectPoBudgetForDebitNote(params: {
        poNo: string;
        dbnNo: string;
        reduceAmount: number;
        currency?: string;
        actorEmpNo?: string | null;
    }): Promise<BudgetTransaction | null> {
        const reduceAmount = Number(Number(params.reduceAmount || 0).toFixed(2));
        if (reduceAmount <= 0) return null;

        const btxRepo = this.getRepository(BudgetTransaction);

        // Idempotency: หากเคยบันทึกการปรับลดสำหรับ DBN_NO นี้แล้วให้ข้าม
        const existingAdjustment = await btxRepo.findOne({
            where: {
                REF_DOC_TYPE: BudgetRefDocType.PO,
                REF_DOC_NO: params.dbnNo,
            },
        });
        if (existingAdjustment) {
            return existingAdjustment;
        }

        // ค้นหา Budget Transaction ของ PO ใบนี้ (เฉพาะ Indirect PO ที่มี Budget)
        const poTransactions = await btxRepo.find({
            where: {
                REF_DOC_TYPE: BudgetRefDocType.PO,
                REF_DOC_NO: params.poNo,
            },
            order: { ID: 'DESC' },
        });
        if (!poTransactions.length) {
            return null;
        }

        const baseTx = poTransactions[0];
        const exchangeRate = Number(baseTx.EXCHANGE_RATE || 1) || 1;
        const amountThb = Number((reduceAmount * exchangeRate).toFixed(2));
        const txDate = new Date().toISOString().slice(0, 10);

        const adjustment = btxRepo.create({
            BUDGET_LINE_ID: baseTx.BUDGET_LINE_ID,
            REF_DOC_TYPE: BudgetRefDocType.PO,
            REF_DOC_NO: params.dbnNo,
            REF_LINE_NO: baseTx.REF_LINE_NO ?? null,
            TX_TYPE: baseTx.TX_TYPE,
            AMOUNT_THB: -Math.abs(amountThb),
            ORIG_CURRENCY: params.currency || baseTx.ORIG_CURRENCY || 'THB',
            ORIG_AMOUNT: -Math.abs(reduceAmount),
            EXCHANGE_RATE: exchangeRate,
            CONSUMER_DIV_ID: baseTx.CONSUMER_DIV_ID ?? null,
            CONSUMER_DEPT_ID: baseTx.CONSUMER_DEPT_ID ?? null,
            CONSUMER_COST_CENTER_ID: baseTx.CONSUMER_COST_CENTER_ID,
            IS_OVER_BUDGET_WARN: false,
            TX_DATE: txDate,
            CREATED_BY: params.actorEmpNo || 'PUR_DBN',
        });

        return btxRepo.save(adjustment);
    }

    async search(filter: DebitNoteSearchFilter = {}) {
        const page = Math.max(1, Number(filter.page) || 1);
        const limit = Math.min(200, Math.max(1, Number(filter.limit) || 50));

        const qb = this.getRepository(PurDebitNote)
            .createQueryBuilder('d')
            .leftJoinAndSelect('d.items', 'items')
            .orderBy('d.CREATED_AT', 'DESC')
            .addOrderBy('d.ID', 'DESC');

        if (filter.status) {
            qb.andWhere('d.STATUS = :status', { status: filter.status });
        }
        if (filter.poNo) {
            qb.andWhere('d.PO_NO = :poNo', { poNo: filter.poNo });
        }
        if (filter.sclNo) {
            qb.andWhere('d.SCL_NO = :sclNo', { sclNo: filter.sclNo });
        }
        if (filter.ordId) {
            qb.andWhere('d.ORD_ID = :ordId', { ordId: Number(filter.ordId) });
        }
        if (filter.keyword && filter.keyword.trim()) {
            const kw = `%${filter.keyword.trim().toUpperCase()}%`;
            qb.andWhere(
                '(UPPER(d.DBN_NO) LIKE :kw OR UPPER(d.SCL_NO) LIKE :kw OR UPPER(d.PO_NO) LIKE :kw OR UPPER(d.VENDOR_CODE) LIKE :kw)',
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
