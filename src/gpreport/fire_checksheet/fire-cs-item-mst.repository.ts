import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, FindOptionsWhere } from 'typeorm';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { FireCsItemMst } from 'src/common/Entities/gpreport/table/FIRE_CS_ITEM_MST.entity';
import { FireCsItemMstKeyDto } from './dto/fire-checksheet-key.dto';
import { SearchFireCsItemMstDto } from './dto/search-fire-cs-item-mst.dto';
import { entityData } from './fire-checksheet.utils';

@Injectable()
export class FireCsItemMstRepository extends BaseRepository {
    constructor(@InjectDataSource('mitsuConnection') dataSource: DataSource) {
        super(dataSource);
    }

    async search(query: SearchFireCsItemMstDto) {
        const { page = 1, limit = 20, ...filters } = query;
        const [data, total] = await this.getRepository(FireCsItemMst).findAndCount({
            where: entityData<FindOptionsWhere<FireCsItemMst>>(filters, []),
            order: { ITEM_ID: 'ASC', TYPE_ID: 'ASC' },
            skip: (page - 1) * limit,
            take: limit,
        });
        return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
    }

    findOne(key: FireCsItemMstKeyDto) {
        return this.getRepository(FireCsItemMst).findOne({ where: key });
    }

    async create(data: FireCsItemMst) {
        await this.getRepository(FireCsItemMst).insert(data);
        return this.findOne({ ITEM_ID: data.ITEM_ID, TYPE_ID: data.TYPE_ID });
    }

    update(key: FireCsItemMstKeyDto, data: Partial<FireCsItemMst>) {
        return this.getRepository(FireCsItemMst).update(key, data);
    }

    delete(key: FireCsItemMstKeyDto) {
        return this.getRepository(FireCsItemMst).delete(key);
    }
}
