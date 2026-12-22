import { Injectable } from '@nestjs/common';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { DataSource } from 'typeorm';
import { InjectDataSource } from '@nestjs/typeorm';
import { DPMS_PACKING_LIST_MAIN } from 'src/common/Entities/workload/views/DPMS_PACKING_LIST_MAIN.entity';

@Injectable()
export class DpmsPackingListMainRepository extends BaseRepository {
    constructor(@InjectDataSource('mitsuConnection') ds: DataSource) {
        super(ds); // นำค่าไปเก็บและใช้ใน BaseRepository
    }

    async findPackingListByMfgNo(mfgNo: string): Promise<DPMS_PACKING_LIST_MAIN[]> {
        return this.getRepository(DPMS_PACKING_LIST_MAIN)
            .createQueryBuilder('main')
            .leftJoinAndSelect('main.DETAILS', 'detail')
            .where('main.VMFGNO = :mfgNo', { mfgNo })
            .orderBy('SUBSTR(main.VCASE, 3, 1)', 'ASC')
            .addOrderBy(
                "CASE WHEN REGEXP_LIKE(SUBSTR(main.VCASE, 4, 1), '^[[:alpha:]]+$') THEN 0 ELSE 1 END",
                'ASC',
            )
            .addOrderBy('main.VCASE', 'ASC')
            .addOrderBy('detail.VMFGNO', 'ASC')
            .addOrderBy('detail.VCASE', 'ASC')
            .addOrderBy('detail.VITEM', 'ASC')
            .addOrderBy('detail.VDRAWING', 'ASC')
            .getMany();
    }
    async findPackingListPoByMfgNo(mfgNo: string): Promise<DPMS_PACKING_LIST_MAIN[]> {
        return this.getRepository(DPMS_PACKING_LIST_MAIN)
            .createQueryBuilder('main')
            .leftJoinAndSelect('main.DETAILS_PO', 'detail')
            .where('main.VMFGNO = :mfgNo', { mfgNo })
            .orderBy('SUBSTR(main.VCASE, 3, 1)', 'ASC')
            .addOrderBy(
                "CASE WHEN REGEXP_LIKE(SUBSTR(main.VCASE, 4, 1), '^[[:alpha:]]+$') THEN 0 ELSE 1 END",
                'ASC',
            )
            .addOrderBy('main.VCASE', 'ASC')
            .addOrderBy('detail.VMFGNO', 'ASC')
            .addOrderBy('detail.VCASE', 'ASC')
            .addOrderBy('detail.VITEM', 'ASC')
            .addOrderBy('detail.VDRAWING', 'ASC')
            .getMany();
    }
}
