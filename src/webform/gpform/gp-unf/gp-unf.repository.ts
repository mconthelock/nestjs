import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { DataSource, In } from 'typeorm';
import { UNIFORM_VIEW } from 'src/common/Entities/gpreport/views/UNIFORM_VIEW.entity';
import { UNIFORM_CATEGORY } from 'src/common/Entities/gpreport/table/UNIFORM_CATEGORY.entity';
import { UNIFORM } from 'src/common/Entities/gpreport/table/UNIFORM.entity';
import { GPUNF_FORM } from 'src/common/Entities/webform/table/GPUNF_FORM.entity';
import { GPUNF_DETAIL } from 'src/common/Entities/webform/table/GPUNF_DETAIL.entity';
import { GPUNF_TYPE } from 'src/common/Entities/webform/table/GPUNF_TYPE.entity';
import { FORM } from 'src/common/Entities/webform/table/FORM.entity';
import { FLOW } from 'src/common/Entities/webform/table/FLOW.entity';
import { now as formatNow } from 'src/common/utils/dayjs.utils';

@Injectable()
export class GpUnfRepository extends BaseRepository {
    constructor(@InjectDataSource('mitsuConnection') ds: DataSource) {
        super(ds);
    }

    findTypes() {
        return this.getRepository(GPUNF_TYPE).find({
            where: { RT_STATUS: 1 },
            order: { RT_ID: 'ASC' },
        });
    }

    findTypeById(rtId: number) {
        return this.getRepository(GPUNF_TYPE).findOne({
            where: { RT_ID: rtId },
        });
    }

    findProductsByIds(prodIds: number[]) {
        if (!prodIds.length) return Promise.resolve([]);
        return this.getRepository(UNIFORM).find({
            where: { PROD_ID: In(prodIds) },
            relations: ['category'],
        });
    }

    async autoApproveForm(
        formKey: {
            NFRMNO: number;
            VORGNO: string;
            CYEAR: string;
            CYEAR2: string;
            NRUNNO: number;
        },
        empno: string,
        ip: string,
        remark: string,
    ) {
        const apvDate = new Date();
        const apvTime = formatNow('HH:mm:ss');

        await this.getRepository(FLOW)
            .createQueryBuilder()
            .update(FLOW)
            .set({
                CAPVSTNO: '1',
                CSTEPST: '5',
                DAPVDATE: apvDate,
                CAPVTIME: apvTime,
                VREALAPV: empno,
                VREMARK: remark,
                VREMOTE: ip,
            })
            .where('NFRMNO = :NFRMNO', { NFRMNO: formKey.NFRMNO })
            .andWhere('VORGNO = :VORGNO', { VORGNO: formKey.VORGNO })
            .andWhere('CYEAR = :CYEAR', { CYEAR: formKey.CYEAR })
            .andWhere('CYEAR2 = :CYEAR2', { CYEAR2: formKey.CYEAR2 })
            .andWhere('NRUNNO = :NRUNNO', { NRUNNO: formKey.NRUNNO })
            .andWhere('CAPVSTNO = :CAPVSTNO', { CAPVSTNO: '0' })
            .execute();

        await this.getRepository(FORM).update(formKey, {
            CST: '2',
        });
    }

    createForm(data: Partial<GPUNF_FORM>) {
        return this.getRepository(GPUNF_FORM).insert(data);
    }

    createDetails(details: Partial<GPUNF_DETAIL>[]) {
        return this.getRepository(GPUNF_DETAIL).insert(details);
    }

    findDetails(formKey: {
        NFRMNO: number;
        VORGNO: string;
        CYEAR: string;
        CYEAR2: string;
        NRUNNO: number;
    }) {
        return this.getRepository(GPUNF_DETAIL).find({
            where: formKey,
            order: { URD_ID: 'ASC' },
        });
    }

    updateDetailQty(
        formKey: {
            NFRMNO: number;
            VORGNO: string;
            CYEAR: string;
            CYEAR2: string;
            NRUNNO: number;
        },
        urdId: number,
        qty: number,
    ) {
        return this.getRepository(GPUNF_DETAIL).update(
            { ...formKey, URD_ID: urdId },
            { QTY: qty },
        );
    }

    getUniformView(options?: any) {
        return this.getRepository(UNIFORM_VIEW).find({ where: options });
    }

    getCategory() {
        return this.getRepository(UNIFORM_CATEGORY).find({
            where: { CATOWNER: '1' },
            order: { CATID: 'ASC' },
        });
    }

    getSize(options?: any) {
        return this.getRepository(UNIFORM).find({ where: options });
    }
}
