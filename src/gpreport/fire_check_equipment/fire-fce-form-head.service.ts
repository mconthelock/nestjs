import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { FireFceFormHead } from 'src/common/Entities/gpreport/table/FIRE_FCE_FORM_HEAD.entity';
import { FireFceHeadKeyDto } from './dto/fire-fce-key.dto';

import { CreateFireFceFormHeadDto, UpdateFireFceFormHeadDto, SearchFireFceFormHeadDto } from './dto/fire-fce-form-head.dto';
import { FireFceFormHeadRepository } from './fire-fce-form-head.repository';
import { entityData, requireChanges, requireSearchValues, validateDto } from '../fire_checksheet/fire-checksheet.utils';
import { checkOperation } from '../fire/fire-check.utils';

@Injectable()
export class FireFceFormHeadService {
    constructor(private readonly repository: FireFceFormHeadRepository) {}

    async search(input: SearchFireFceFormHeadDto) {
        const { page, limit, ...filters } = await validateDto(SearchFireFceFormHeadDto, input);
        requireSearchValues(filters);
        return checkOperation(() => this.repository.search(entityData(filters), page, limit));
    }

    async findOne(input: FireFceHeadKeyDto) {
        const key = await validateDto(FireFceHeadKeyDto, input);
        const row = await checkOperation(() => this.repository.findOne(key));
        if (!row) throw new NotFoundException('FIRE_FCE_FORM_HEAD_NOT_FOUND');
        return row;
    }

    async create(input: CreateFireFceFormHeadDto) {
        const data = await validateDto(CreateFireFceFormHeadDto, input);
        const key = await validateDto(FireFceHeadKeyDto, data);
        return checkOperation(async () => {
            if (await this.repository.findOne(key)) throw new ConflictException('FIRE_FCE_DUPLICATE_HEAD');
            await this.repository.insert(entityData<FireFceFormHead>(data));
            return this.findOne(key);
        }, 'FIRE_FCE_DUPLICATE_RECORD');
    }

    async update(input: FireFceHeadKeyDto, body: UpdateFireFceFormHeadDto) {
        const key = await validateDto(FireFceHeadKeyDto, input);
        const data = await validateDto(UpdateFireFceFormHeadDto, body);
        requireChanges(data);
        if (data.TYPE_ID !== undefined) {
            const current = await this.findOne(key);
            if (current.TYPE_ID !== data.TYPE_ID && await checkOperation(() => this.repository.hasDetails(key))) {
                throw new ConflictException('FIRE_FCE_FORM_HAS_DETAILS');
            }
        }
        const result = await checkOperation(() => this.repository.update(key, entityData(data)));
        if (!result.affected) throw new NotFoundException('FIRE_FCE_FORM_HEAD_NOT_FOUND');
        return this.findOne(key);
    }

    async remove(input: FireFceHeadKeyDto) {
        const key = await validateDto(FireFceHeadKeyDto, input);
        if (await checkOperation(() => this.repository.hasDetails(key))) {
            throw new ConflictException('FIRE_FCE_FORM_HAS_DETAILS');
        }
        const result = await checkOperation(() => this.repository.delete(key));
        if (!result.affected) throw new NotFoundException('FIRE_FCE_FORM_HEAD_NOT_FOUND');
        return { message: 'FIRE_FCE_FORM_HEAD_DELETED', ...key };
    }
}
