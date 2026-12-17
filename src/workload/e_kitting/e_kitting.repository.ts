import { Injectable } from '@nestjs/common';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { DataSource } from 'typeorm';
import { InjectDataSource } from '@nestjs/typeorm';
import { EKittingMasterDwg } from 'src/common/Entities/workload/table/EKITTING_MASTER_DWG.entity';
import { V_Q141KP_KITTING_LIST } from 'src/common/Entities/workload/views/V_Q141KP_KITTING_LIST.entity';
import { CreateEKittingDto } from './dto/create-e_kitting.dto';
import { CheckResultDto } from './dto/checkResult.dto';
import { EKITTING_CHECK_RESULT } from 'src/common/Entities/workload/table/EKITTING_CHECK_RESULT';
import { M008KP } from 'src/common/Entities/datacenter/table/M008KP.entity';

@Injectable()
export class EKittingRepository extends BaseRepository {
    constructor(
        @InjectDataSource('mitsuConnection') private readonly wk: DataSource,
        @InjectDataSource('datacenterConnection') private readonly datacenter: DataSource,
    ) {
        super(wk);
    }

    findQ141KP(order: string, item: string) {
        return this.wk
            .createQueryBuilder()
            .select('*')
            .from('WORKLOAD.Q141KP', 'Q')
            .where('Q.Q41K01 = :order', { order })
            // .leftJoin('(WORKLOAD.S010MP)', 'S', 'Q.Q41K01 = S.S01M01 and Q.Q41K03 = S.S01M06')
            .andWhere('Q.Q41K03 = :item', { item })
            .orderBy('Q.Q41K07,Q.Q41K05', 'ASC')
            .getRawMany();
    }

    search(order, packing) {
        const result = this.wk
            .createQueryBuilder()
            .select('*')
            .from(V_Q141KP_KITTING_LIST, 'Q')
            .where('Q.S11M01 LIKE :order', { order: `_${order}_` })
            .andWhere('Q.S11M02 = :packing', { packing })
            .orderBy('Q.Q41K01,Q.Q41K03,Q.Q41K04,Q.Q41K07,TO_NUMBER(Q.Q41K05)');
        return result.getRawMany();
    }

    getM008KP(jun: string, p?: string) {
        return this.datacenter.getRepository(M008KP).find({
            where: {
                M8K01: jun,
                ...(p !== undefined ? { M8K02: p } : {}),
            },
        });
    }

    async getMaster(item?: string) {
        const rows = await this.getRepository(EKittingMasterDwg).find({
            where: item ? { ITEM: item } : {},
            order: { ITEM: 'ASC', DWG: 'ASC' },
        });
        const grouped = new Map<string, { ITEM: string; DWG: string[] }>();

        for (const { ITEM, DWG } of rows) {
            let item = grouped.get(ITEM);
            if (!item) {
                item = { ITEM, DWG: [] };
                grouped.set(ITEM, item);
            }
            item.DWG.push(DWG);
        }

        return Array.from(grouped.values());
    }

    async saveMaster(dto: CreateEKittingDto) {
        return this.getRepository(EKittingMasterDwg).save({
            ITEM: dto.ITEM,
            DWG: dto.DWG,
            CREATED_BY: dto.EMPNO,
            CREATED_AT: new Date(),
        });
    }

    async deleteMaster(ITEM: string, DWG: string) {
        return this.getRepository(EKittingMasterDwg).delete({ ITEM, DWG });
    }

    async saveResult(dto: CheckResultDto) {
        return this.getRepository(EKITTING_CHECK_RESULT).save(dto);
    }
}
