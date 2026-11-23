import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, FindOptionsWhere } from 'typeorm';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { FireCsColumnMapMst } from 'src/common/Entities/gpreport/table/FIRE_CS_COLUMN_MAP_MST.entity';
import { FireCsColumnMapMstKeyDto } from './dto/fire-checksheet-key.dto';
import { SearchFireCsColumnMapMstDto } from './dto/search-fire-cs-column-map-mst.dto';
import { entityData } from './fire-checksheet.utils';

@Injectable()
export class FireCsColumnMapMstRepository extends BaseRepository {
    constructor(@InjectDataSource('mitsuConnection') dataSource: DataSource) {
        super(dataSource);
    }

    async search(query: SearchFireCsColumnMapMstDto) {
        const { page = 1, limit = 20, ...filters } = query;
        const [data, total] = await this.getRepository(FireCsColumnMapMst).findAndCount({
            where: entityData<FindOptionsWhere<FireCsColumnMapMst>>(filters, []),
            order: { TYPE_ID: 'ASC', EXCEL_COLUMN: 'ASC' },
            skip: (page - 1) * limit,
            take: limit,
        });
        return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
    }

    findOne(key: FireCsColumnMapMstKeyDto) {
        return this.getRepository(FireCsColumnMapMst).findOne({ where: key });
    }

    async create(data: FireCsColumnMapMst) {
        await this.getRepository(FireCsColumnMapMst).insert(data);
        return this.findOne({ TYPE_ID: data.TYPE_ID, EXCEL_COLUMN: data.EXCEL_COLUMN });
    }

    update(key: FireCsColumnMapMstKeyDto, data: Partial<FireCsColumnMapMst>) {
        return this.getRepository(FireCsColumnMapMst).update(key, data);
    }

    delete(key: FireCsColumnMapMstKeyDto) {
        return this.getRepository(FireCsColumnMapMst).delete(key);
    }
}
