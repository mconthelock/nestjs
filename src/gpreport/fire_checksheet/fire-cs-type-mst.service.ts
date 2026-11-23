import { Injectable, NotFoundException } from '@nestjs/common';
import { FireCsTypeMst } from 'src/common/Entities/gpreport/table/FIRE_CS_TYPE_MST.entity';
import { FireCsTypeMstRepository } from './fire-cs-type-mst.repository';
import { FireCsTypeMstKeyDto } from './dto/fire-checksheet-key.dto';
import { CreateFireCsTypeMstDto } from './dto/create-fire-cs-type-mst.dto';
import { UpdateFireCsTypeMstDto } from './dto/update-fire-cs-type-mst.dto';
import { SearchFireCsTypeMstDto } from './dto/search-fire-cs-type-mst.dto';
import { database, entityData, requireChanges, requireSearchValues, validateDto } from './fire-checksheet.utils';

@Injectable()
export class FireCsTypeMstService {
    constructor(private readonly repository: FireCsTypeMstRepository) {}

    async search(input: SearchFireCsTypeMstDto) {
        const query = await validateDto(SearchFireCsTypeMstDto, input);
        requireSearchValues(query);
        return database(() => this.repository.search(query));
    }

    async findOne(input: FireCsTypeMstKeyDto) {
        const key = await validateDto(FireCsTypeMstKeyDto, input);
        const record = await database(() => this.repository.findOne(key));
        if (!record) throw new NotFoundException('FIRE_CS_TYPE_MST_NOT_FOUND');
        return record;
    }

    async create(input: CreateFireCsTypeMstDto) {
        const dto = await validateDto(CreateFireCsTypeMstDto, input);
        return database(() => this.repository.create(entityData<FireCsTypeMst>(dto, [])));
    }

    async update(input: FireCsTypeMstKeyDto, body: UpdateFireCsTypeMstDto) {
        const key = await validateDto(FireCsTypeMstKeyDto, input);
        const patch = await validateDto(UpdateFireCsTypeMstDto, body);
        requireChanges(patch);
        const current = await this.findOne(key);
        await validateDto(CreateFireCsTypeMstDto, { ...current, ...patch } as unknown as CreateFireCsTypeMstDto);
        const result = await database(() => this.repository.update(key, entityData<Partial<FireCsTypeMst>>(patch, [])));
        if (!result.affected) throw new NotFoundException('FIRE_CS_TYPE_MST_NOT_FOUND');
        return this.findOne(key);
    }

    async remove(input: FireCsTypeMstKeyDto) {
        const key = await validateDto(FireCsTypeMstKeyDto, input);
        const result = await database(() => this.repository.delete(key));
        if (!result.affected) throw new NotFoundException('FIRE_CS_TYPE_MST_NOT_FOUND');
        return { message: 'FIRE_CS_TYPE_MST_DELETED', ...key };
    }
}
