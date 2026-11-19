import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { FireCsFormResult } from 'src/common/Entities/gpreport/table/FIRE_CS_FORM_RESULT.entity';
import { FireCsFormResultRepository } from './fire-cs-form-result.repository';
import { FireCsFormResultKeyDto } from './dto/fire-checksheet-key.dto';
import { CreateFireCsFormResultDto } from './dto/create-fire-cs-form-result.dto';
import { UpdateFireCsFormResultDto } from './dto/update-fire-cs-form-result.dto';
import { SearchFireCsFormResultDto } from './dto/search-fire-cs-form-result.dto';
import { database, entityData, requireChanges, requireSearchValues, validateDto } from './fire-checksheet.utils';

@Injectable()
export class FireCsFormResultService {
    constructor(private readonly repository: FireCsFormResultRepository) {}

    async search(input: SearchFireCsFormResultDto) {
        const query = await validateDto(SearchFireCsFormResultDto, input);
        requireSearchValues(query);
        return database(() => this.repository.search(query));
    }

    async findOne(input: FireCsFormResultKeyDto) {
        const key = await validateDto(FireCsFormResultKeyDto, input);
        const record = await database(() => this.repository.findOne(key));
        if (!record) throw new NotFoundException('FIRE_CS_FORM_RESULT_NOT_FOUND');
        return record;
    }

    async create(input: CreateFireCsFormResultDto) {
        const dto = await validateDto(CreateFireCsFormResultDto, input);
        this.validateState(dto);
        return database(() => this.repository.create(entityData<FireCsFormResult>(dto, ['VALUE_DATE'])));
    }

    async update(input: FireCsFormResultKeyDto, body: UpdateFireCsFormResultDto) {
        const key = await validateDto(FireCsFormResultKeyDto, input);
        const patch = await validateDto(UpdateFireCsFormResultDto, body);
        requireChanges(patch);
        const current = await this.findOne(key);
        const merged = await validateDto(CreateFireCsFormResultDto, { ...current, ...patch } as unknown as CreateFireCsFormResultDto);
        this.validateState(merged);
        const result = await database(() => this.repository.update(key, entityData<Partial<FireCsFormResult>>(patch, ['VALUE_DATE'])));
        if (!result.affected) throw new NotFoundException('FIRE_CS_FORM_RESULT_NOT_FOUND');
        return this.findOne(key);
    }

    async remove(input: FireCsFormResultKeyDto) {
        const key = await validateDto(FireCsFormResultKeyDto, input);
        const result = await database(() => this.repository.delete(key));
        if (!result.affected) throw new NotFoundException('FIRE_CS_FORM_RESULT_NOT_FOUND');
        return { message: 'FIRE_CS_FORM_RESULT_DELETED', ...key };
    }

    private validateState(data: CreateFireCsFormResultDto) {
        const hasText = data.VALUE_TEXT != null;
        const hasNumber = data.VALUE_NUMBER != null;
        const hasDate = data.VALUE_DATE != null;
        const valid = (['TEXT', 'CHOICE'].includes(data.VALUE_TYPE) && hasText && !hasNumber && !hasDate)
            || (data.VALUE_TYPE === 'NUMBER' && !hasText && hasNumber && !hasDate)
            || (data.VALUE_TYPE === 'DATE' && !hasText && !hasNumber && hasDate);
        if (!valid) throw new BadRequestException('RESULT_VALUE_MUST_MATCH_VALUE_TYPE');
    }
}
