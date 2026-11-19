import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, FindOptionsWhere } from 'typeorm';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { FireCsFormHead } from 'src/common/Entities/gpreport/table/FIRE_CS_FORM_HEAD.entity';
import { FireCsFormHeadKeyDto } from './dto/fire-checksheet-key.dto';
import { SearchFireCsFormHeadDto } from './dto/search-fire-cs-form-head.dto';
import { entityData } from './fire-checksheet.utils';

@Injectable()
export class FireCsFormHeadRepository extends BaseRepository {
    constructor(@InjectDataSource('mitsuConnection') dataSource: DataSource) {
        super(dataSource);
    }

    async search(query: SearchFireCsFormHeadDto) {
        const { page = 1, limit = 20, ...filters } = query;
        const [data, total] = await this.getRepository(FireCsFormHead).findAndCount({
            where: entityData<FindOptionsWhere<FireCsFormHead>>(filters, []),
            order: { NFRMNO: 'ASC', VORGNO: 'ASC', CYEAR: 'ASC', CYEAR2: 'ASC', NRUNNO: 'ASC' },
            skip: (page - 1) * limit,
            take: limit,
        });
        return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
    }

    findOne(key: FireCsFormHeadKeyDto) {
        return this.getRepository(FireCsFormHead).findOne({ where: key });
    }

    async create(data: FireCsFormHead) {
        await this.getRepository(FireCsFormHead).insert(data);
        return this.findOne({ NFRMNO: data.NFRMNO, VORGNO: data.VORGNO, CYEAR: data.CYEAR, CYEAR2: data.CYEAR2, NRUNNO: data.NRUNNO });
    }

    update(key: FireCsFormHeadKeyDto, data: Partial<FireCsFormHead>) {
        return this.getRepository(FireCsFormHead).update(key, data);
    }

    delete(key: FireCsFormHeadKeyDto) {
        return this.getRepository(FireCsFormHead).delete(key);
    }
}
