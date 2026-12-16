import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { DataSource } from 'typeorm';
import { UNIFORM_VIEW } from 'src/common/Entities/gpreport/views/UNIFORM_VIEW.entity';
import { UNIFORM_CATEGORY } from 'src/common/Entities/gpreport/table/UNIFORM_CATEGORY.entity';
import { UNIFORM } from 'src/common/Entities/gpreport/table/UNIFORM.entity';
import { GPUNF_FORM } from 'src/common/Entities/webform/table/GPUNF_FORM.entity';
import { GPUNF_DETAIL } from 'src/common/Entities/webform/table/GPUNF_DETAIL.entity';
import { GPUNF_TYPE } from 'src/common/Entities/webform/table/GPUNF_TYPE.entity';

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

    createForm(data: Partial<GPUNF_FORM>) {
        return this.getRepository(GPUNF_FORM).insert(data);
    }

    createDetails(details: Partial<GPUNF_DETAIL>[]) {
        return this.getRepository(GPUNF_DETAIL).insert(details);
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
