import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { FireCsFormDetail } from 'src/common/Entities/gpreport/table/FIRE_CS_FORM_DETAIL.entity';
import { FireCsFormDetailRepository } from './fire-cs-form-detail.repository';
import { FireCsFormDetailKeyDto } from './dto/fire-checksheet-key.dto';
import { CreateFireCsFormDetailDto } from './dto/create-fire-cs-form-detail.dto';
import { UpdateFireCsFormDetailDto } from './dto/update-fire-cs-form-detail.dto';
import { SearchFireCsFormDetailDto } from './dto/search-fire-cs-form-detail.dto';
import { database, entityData, requireChanges, requireSearchValues, validateDto } from './fire-checksheet.utils';

@Injectable()
export class FireCsFormDetailService {
    constructor(private readonly repository: FireCsFormDetailRepository) {}

    async search(input: SearchFireCsFormDetailDto) {
        const query = await validateDto(SearchFireCsFormDetailDto, input);
        requireSearchValues(query);
        return database(() => this.repository.search(query));
    }

    async findOne(input: FireCsFormDetailKeyDto) {
        const key = await validateDto(FireCsFormDetailKeyDto, input);
        const record = await database(() => this.repository.findOne(key));
        if (!record) throw new NotFoundException('FIRE_CS_FORM_DETAIL_NOT_FOUND');
        return record;
    }

    async create(input: CreateFireCsFormDetailDto) {
        const dto = await validateDto(CreateFireCsFormDetailDto, input);
        this.validateState(dto);
        return database(() => this.repository.create(entityData<FireCsFormDetail>(dto, ['INSPECTED_AT'])));
    }

    async update(input: FireCsFormDetailKeyDto, body: UpdateFireCsFormDetailDto) {
        const key = await validateDto(FireCsFormDetailKeyDto, input);
        const patch = await validateDto(UpdateFireCsFormDetailDto, body);
        requireChanges(patch);
        const current = await this.findOne(key);
        const merged = await validateDto(CreateFireCsFormDetailDto, { ...current, ...patch } as unknown as CreateFireCsFormDetailDto);
        this.validateState(merged);
        const result = await database(() => this.repository.update(key, entityData<Partial<FireCsFormDetail>>(patch, ['INSPECTED_AT'])));
        if (!result.affected) throw new NotFoundException('FIRE_CS_FORM_DETAIL_NOT_FOUND');
        return this.findOne(key);
    }

    async remove(input: FireCsFormDetailKeyDto) {
        const key = await validateDto(FireCsFormDetailKeyDto, input);
        const result = await database(() => this.repository.delete(key));
        if (!result.affected) throw new NotFoundException('FIRE_CS_FORM_DETAIL_NOT_FOUND');
        return { message: 'FIRE_CS_FORM_DETAIL_DELETED', ...key };
    }

    private validateState(data: CreateFireCsFormDetailDto) {
        if (data.INSPECTOR_CODE == null && data.INSPECTOR_NAME == null) {
            throw new BadRequestException('INSPECTOR_CODE_OR_NAME_REQUIRED');
        }
    }
}
