import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, FindOptionsWhere } from 'typeorm';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { FireCsFormItem } from 'src/common/Entities/gpreport/table/FIRE_CS_FORM_ITEM.entity';
import { FireCsFormItemKeyDto } from './dto/fire-checksheet-key.dto';
import { SearchFireCsFormItemDto } from './dto/search-fire-cs-form-item.dto';
import { entityData } from './fire-checksheet.utils';

@Injectable()
export class FireCsFormItemRepository extends BaseRepository {
    constructor(@InjectDataSource('mitsuConnection') dataSource: DataSource) {
        super(dataSource);
    }

    async search(query: SearchFireCsFormItemDto) {
        const { page = 1, limit = 20, ...filters } = query;
        const [data, total] = await this.getRepository(FireCsFormItem).findAndCount({
            where: entityData<FindOptionsWhere<FireCsFormItem>>(filters, []),
            order: { NFRMNO: 'ASC', VORGNO: 'ASC', CYEAR: 'ASC', CYEAR2: 'ASC', NRUNNO: 'ASC', ITEM_ID: 'ASC' },
            skip: (page - 1) * limit,
            take: limit,
        });
        return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
    }

    findOne(key: FireCsFormItemKeyDto) {
        return this.getRepository(FireCsFormItem).findOne({ where: key });
    }

    async create(data: FireCsFormItem) {
        await this.getRepository(FireCsFormItem).insert(data);
        return this.findOne({ NFRMNO: data.NFRMNO, VORGNO: data.VORGNO, CYEAR: data.CYEAR, CYEAR2: data.CYEAR2, NRUNNO: data.NRUNNO, ITEM_ID: data.ITEM_ID });
    }

    update(key: FireCsFormItemKeyDto, data: Partial<FireCsFormItem>) {
        return this.getRepository(FireCsFormItem).update(key, data);
    }

    delete(key: FireCsFormItemKeyDto) {
        return this.getRepository(FireCsFormItem).delete(key);
    }
}
