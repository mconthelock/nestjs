import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, FindOptionsWhere } from 'typeorm';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { FireCsFormResult } from 'src/common/Entities/gpreport/table/FIRE_CS_FORM_RESULT.entity';
import { FireCsFormResultKeyDto } from './dto/fire-checksheet-key.dto';
import { SearchFireCsFormResultDto } from './dto/search-fire-cs-form-result.dto';
import { entityData } from './fire-checksheet.utils';

@Injectable()
export class FireCsFormResultRepository extends BaseRepository {
    constructor(@InjectDataSource('mitsuConnection') dataSource: DataSource) {
        super(dataSource);
    }

    async search(query: SearchFireCsFormResultDto) {
        const { page = 1, limit = 20, ...filters } = query;
        const [data, total] = await this.getRepository(FireCsFormResult).findAndCount({
            where: entityData<FindOptionsWhere<FireCsFormResult>>(filters, ['VALUE_DATE']),
            order: { NFRMNO: 'ASC', VORGNO: 'ASC', CYEAR: 'ASC', CYEAR2: 'ASC', NRUNNO: 'ASC', DID: 'ASC', ITEM_ID: 'ASC' },
            skip: (page - 1) * limit,
            take: limit,
        });
        return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
    }

    findOne(key: FireCsFormResultKeyDto) {
        return this.getRepository(FireCsFormResult).findOne({ where: key });
    }

    async create(data: FireCsFormResult) {
        await this.getRepository(FireCsFormResult).insert(data);
        return this.findOne({ NFRMNO: data.NFRMNO, VORGNO: data.VORGNO, CYEAR: data.CYEAR, CYEAR2: data.CYEAR2, NRUNNO: data.NRUNNO, DID: data.DID, ITEM_ID: data.ITEM_ID });
    }

    update(key: FireCsFormResultKeyDto, data: Partial<FireCsFormResult>) {
        return this.getRepository(FireCsFormResult).update(key, data);
    }

    delete(key: FireCsFormResultKeyDto) {
        return this.getRepository(FireCsFormResult).delete(key);
    }
}
