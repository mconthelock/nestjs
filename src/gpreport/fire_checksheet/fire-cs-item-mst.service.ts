import { Injectable, NotFoundException } from '@nestjs/common';
import { FireCsItemMst } from 'src/common/Entities/gpreport/table/FIRE_CS_ITEM_MST.entity';
import { FireCsItemMstRepository } from './fire-cs-item-mst.repository';
import { FireCsItemMstKeyDto } from './dto/fire-checksheet-key.dto';
import { CreateFireCsItemMstDto } from './dto/create-fire-cs-item-mst.dto';
import { UpdateFireCsItemMstDto } from './dto/update-fire-cs-item-mst.dto';
import { SearchFireCsItemMstDto } from './dto/search-fire-cs-item-mst.dto';
import { database, entityData, requireChanges, requireSearchValues, validateDto } from './fire-checksheet.utils';

@Injectable()
export class FireCsItemMstService {
    constructor(private readonly repository: FireCsItemMstRepository) {}

    async search(input: SearchFireCsItemMstDto) {
        const query = await validateDto(SearchFireCsItemMstDto, input);
        requireSearchValues(query);
        return database(() => this.repository.search(query));
    }

    async findOne(input: FireCsItemMstKeyDto) {
        const key = await validateDto(FireCsItemMstKeyDto, input);
        const record = await database(() => this.repository.findOne(key));
        if (!record) throw new NotFoundException('FIRE_CS_ITEM_MST_NOT_FOUND');
        return record;
    }

    async create(input: CreateFireCsItemMstDto) {
        const dto = await validateDto(CreateFireCsItemMstDto, input);
        return database(() => this.repository.create(entityData<FireCsItemMst>(dto, [])));
    }

    async update(input: FireCsItemMstKeyDto, body: UpdateFireCsItemMstDto) {
        const key = await validateDto(FireCsItemMstKeyDto, input);
        const patch = await validateDto(UpdateFireCsItemMstDto, body);
        requireChanges(patch);
        const current = await this.findOne(key);
        await validateDto(CreateFireCsItemMstDto, { ...current, ...patch } as unknown as CreateFireCsItemMstDto);
        const result = await database(() => this.repository.update(key, entityData<Partial<FireCsItemMst>>(patch, [])));
        if (!result.affected) throw new NotFoundException('FIRE_CS_ITEM_MST_NOT_FOUND');
        return this.findOne(key);
    }

    async remove(input: FireCsItemMstKeyDto) {
        const key = await validateDto(FireCsItemMstKeyDto, input);
        const result = await database(() => this.repository.delete(key));
        if (!result.affected) throw new NotFoundException('FIRE_CS_ITEM_MST_NOT_FOUND');
        return { message: 'FIRE_CS_ITEM_MST_DELETED', ...key };
    }
}
