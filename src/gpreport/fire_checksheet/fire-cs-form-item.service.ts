import { Injectable, NotFoundException } from '@nestjs/common';
import { FireCsFormItem } from 'src/common/Entities/gpreport/table/FIRE_CS_FORM_ITEM.entity';
import { FireCsFormItemRepository } from './fire-cs-form-item.repository';
import { FireCsFormItemKeyDto } from './dto/fire-checksheet-key.dto';
import { CreateFireCsFormItemDto } from './dto/create-fire-cs-form-item.dto';
import { UpdateFireCsFormItemDto } from './dto/update-fire-cs-form-item.dto';
import { SearchFireCsFormItemDto } from './dto/search-fire-cs-form-item.dto';
import { database, entityData, requireChanges, requireSearchValues, validateDto } from './fire-checksheet.utils';

@Injectable()
export class FireCsFormItemService {
    constructor(private readonly repository: FireCsFormItemRepository) {}

    async search(input: SearchFireCsFormItemDto) {
        const query = await validateDto(SearchFireCsFormItemDto, input);
        requireSearchValues(query);
        return database(() => this.repository.search(query));
    }

    async findOne(input: FireCsFormItemKeyDto) {
        const key = await validateDto(FireCsFormItemKeyDto, input);
        const record = await database(() => this.repository.findOne(key));
        if (!record) throw new NotFoundException('FIRE_CS_FORM_ITEM_NOT_FOUND');
        return record;
    }

    async create(input: CreateFireCsFormItemDto) {
        const dto = await validateDto(CreateFireCsFormItemDto, input);
        return database(() => this.repository.create(entityData<FireCsFormItem>(dto, [])));
    }

    async update(input: FireCsFormItemKeyDto, body: UpdateFireCsFormItemDto) {
        const key = await validateDto(FireCsFormItemKeyDto, input);
        const patch = await validateDto(UpdateFireCsFormItemDto, body);
        requireChanges(patch);
        const current = await this.findOne(key);
        await validateDto(CreateFireCsFormItemDto, { ...current, ...patch } as unknown as CreateFireCsFormItemDto);
        const result = await database(() => this.repository.update(key, entityData<Partial<FireCsFormItem>>(patch, [])));
        if (!result.affected) throw new NotFoundException('FIRE_CS_FORM_ITEM_NOT_FOUND');
        return this.findOne(key);
    }

    async remove(input: FireCsFormItemKeyDto) {
        const key = await validateDto(FireCsFormItemKeyDto, input);
        const result = await database(() => this.repository.delete(key));
        if (!result.affected) throw new NotFoundException('FIRE_CS_FORM_ITEM_NOT_FOUND');
        return { message: 'FIRE_CS_FORM_ITEM_DELETED', ...key };
    }
}
