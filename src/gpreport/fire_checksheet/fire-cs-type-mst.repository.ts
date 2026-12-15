import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, FindOptionsWhere } from 'typeorm';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { FireCsTypeMst } from 'src/common/Entities/gpreport/table/FIRE_CS_TYPE_MST.entity';
import { FireCsTypeMstKeyDto } from './dto/fire-checksheet-key.dto';
import { SearchFireCsTypeMstDto } from './dto/search-fire-cs-type-mst.dto';
import { entityData } from './fire-checksheet.utils';

@Injectable()
export class FireCsTypeMstRepository extends BaseRepository {
    constructor(@InjectDataSource('mitsuConnection') dataSource: DataSource) {
        super(dataSource);
    }

    async search(query: SearchFireCsTypeMstDto) {
        const { page = 1, limit = 20, ...filters } = query;
        const [data, total] = await this.getRepository(FireCsTypeMst).findAndCount({
            where: entityData<FindOptionsWhere<FireCsTypeMst>>(filters, []),
            order: { TYPE_ID: 'ASC' },
            skip: (page - 1) * limit,
            take: limit,
        });
        return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
    }

    findOne(key: FireCsTypeMstKeyDto) {
        return this.getRepository(FireCsTypeMst).findOne({ where: key });
    }

    async create(data: FireCsTypeMst) {
        await this.getRepository(FireCsTypeMst).insert(data);
        return this.findOne({ TYPE_ID: data.TYPE_ID });
    }

    update(key: FireCsTypeMstKeyDto, data: Partial<FireCsTypeMst>) {
        return this.getRepository(FireCsTypeMst).update(key, data);
    }

    delete(key: FireCsTypeMstKeyDto) {
        return this.getRepository(FireCsTypeMst).delete(key);
    }
}
