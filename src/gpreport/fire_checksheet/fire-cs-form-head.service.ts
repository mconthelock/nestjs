import { Injectable, NotFoundException } from '@nestjs/common';
import { FireCsFormHead } from 'src/common/Entities/gpreport/table/FIRE_CS_FORM_HEAD.entity';
import { FireCsFormHeadRepository } from './fire-cs-form-head.repository';
import { FireCsFormHeadKeyDto } from './dto/fire-checksheet-key.dto';
import { CreateFireCsFormHeadDto } from './dto/create-fire-cs-form-head.dto';
import { UpdateFireCsFormHeadDto } from './dto/update-fire-cs-form-head.dto';
import { SearchFireCsFormHeadDto } from './dto/search-fire-cs-form-head.dto';
import { database, entityData, requireChanges, requireSearchValues, validateDto } from './fire-checksheet.utils';

@Injectable()
export class FireCsFormHeadService {
    constructor(private readonly repository: FireCsFormHeadRepository) {}

    async search(input: SearchFireCsFormHeadDto) {
        const query = await validateDto(SearchFireCsFormHeadDto, input);
        requireSearchValues(query);
        return database(() => this.repository.search(query));
    }

    async findOne(input: FireCsFormHeadKeyDto) {
        const key = await validateDto(FireCsFormHeadKeyDto, input);
        const record = await database(() => this.repository.findOne(key));
        if (!record) throw new NotFoundException('FIRE_CS_FORM_HEAD_NOT_FOUND');
        return record;
    }

    async create(input: CreateFireCsFormHeadDto) {
        const dto = await validateDto(CreateFireCsFormHeadDto, input);
        return database(() => this.repository.create(entityData<FireCsFormHead>(dto, [])));
    }

    async update(input: FireCsFormHeadKeyDto, body: UpdateFireCsFormHeadDto) {
        const key = await validateDto(FireCsFormHeadKeyDto, input);
        const patch = await validateDto(UpdateFireCsFormHeadDto, body);
        requireChanges(patch);
        const current = await this.findOne(key);
        await validateDto(CreateFireCsFormHeadDto, { ...current, ...patch } as unknown as CreateFireCsFormHeadDto);
        const result = await database(() => this.repository.update(key, entityData<Partial<FireCsFormHead>>(patch, [])));
        if (!result.affected) throw new NotFoundException('FIRE_CS_FORM_HEAD_NOT_FOUND');
        return this.findOne(key);
    }

    async remove(input: FireCsFormHeadKeyDto) {
        const key = await validateDto(FireCsFormHeadKeyDto, input);
        const result = await database(() => this.repository.delete(key));
        if (!result.affected) throw new NotFoundException('FIRE_CS_FORM_HEAD_NOT_FOUND');
        return { message: 'FIRE_CS_FORM_HEAD_DELETED', ...key };
    }
}
