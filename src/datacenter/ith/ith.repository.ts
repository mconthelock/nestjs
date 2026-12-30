import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { ITH } from 'src/common/Entities/datacenter/table/ITH.entity';

export interface IthPurchaseReceiptQuery {
    lastSeq?: number | null;
    lookbackDays?: number;
    limit?: number;
}

@Injectable()
export class IthRepository extends BaseRepository {
    constructor(@InjectDataSource('datacenterConnection') ds: DataSource) {
        super(ds);
    }

    private formatDateInt(date: Date): number {
        const y = date.getFullYear();
        const m = String(date.getMonth() + 1).padStart(2, '0');
        const d = String(date.getDate()).padStart(2, '0');
        return Number(`${y}${m}${d}`);
    }

    /**
     * ดึงรายการรับสินค้า (TTYPE = 'P') จาก AMECMFG.ITH
     * รองรับทั้ง Incremental Cursor (TSEQ > lastSeq) และ Sliding Lookback 3 วัน
     */
    async findPurchaseReceipts(
        options: IthPurchaseReceiptQuery = {},
    ): Promise<ITH[]> {
        const { lastSeq, lookbackDays = 3, limit = 1000 } = options;

        const lookbackDate = new Date();
        lookbackDate.setDate(lookbackDate.getDate() - lookbackDays);
        const minDateInt = this.formatDateInt(lookbackDate);

        const qb = this.getRepository(ITH)
            .createQueryBuilder('ith')
            .where('ith.TTYPE = :ttype', { ttype: 'P' });

        if (lastSeq !== undefined && lastSeq !== null && Number.isFinite(lastSeq)) {
            qb.andWhere(
                '(ith.TSEQ > :lastSeq OR ith.TTDTE >= :minDateInt)',
                { lastSeq, minDateInt },
            );
        } else {
            qb.andWhere('ith.TTDTE >= :minDateInt', { minDateInt });
        }

        qb.orderBy('ith.TSEQ', 'ASC')
            .addOrderBy('ith.TTDTE', 'ASC')
            .take(limit);

        return qb.getMany();
    }
}
