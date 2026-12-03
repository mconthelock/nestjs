import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, FindOptionsWhere } from 'typeorm';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { FireCsFormDetail } from 'src/common/Entities/gpreport/table/FIRE_CS_FORM_DETAIL.entity';
import { FireCsFormDetailKeyDto } from './dto/fire-checksheet-key.dto';
import { SearchFireCsFormDetailDto } from './dto/search-fire-cs-form-detail.dto';
import { entityData } from './fire-checksheet.utils';

@Injectable()
export class FireCsFormDetailRepository extends BaseRepository {
    constructor(@InjectDataSource('mitsuConnection') dataSource: DataSource) {
        super(dataSource);
    }

    async search(query: SearchFireCsFormDetailDto) {
        const { page = 1, limit = 20, ...filters } = query;
        const [data, total] = await this.getRepository(FireCsFormDetail).findAndCount({
            where: entityData<FindOptionsWhere<FireCsFormDetail>>(filters, ['INSPECTED_AT']),
            order: { NFRMNO: 'ASC', VORGNO: 'ASC', CYEAR: 'ASC', CYEAR2: 'ASC', NRUNNO: 'ASC', DID: 'ASC' },
            skip: (page - 1) * limit,
            take: limit,
        });
        return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
    }

    findOne(key: FireCsFormDetailKeyDto) {
        return this.getRepository(FireCsFormDetail).findOne({ where: key });
    }

    async create(data: FireCsFormDetail) {
        await this.getRepository(FireCsFormDetail).insert(data);
        return this.findOne({ NFRMNO: data.NFRMNO, VORGNO: data.VORGNO, CYEAR: data.CYEAR, CYEAR2: data.CYEAR2, NRUNNO: data.NRUNNO, DID: data.DID });
    }

    update(key: FireCsFormDetailKeyDto, data: Partial<FireCsFormDetail>) {
        return this.getRepository(FireCsFormDetail).update(key, data);
    }

    delete(key: FireCsFormDetailKeyDto) {
        return this.getRepository(FireCsFormDetail).delete(key);
    }
}
