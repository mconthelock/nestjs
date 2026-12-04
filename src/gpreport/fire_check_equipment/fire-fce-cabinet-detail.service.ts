import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { FireFceCabinetDetail } from 'src/common/Entities/gpreport/table/FIRE_FCE_CABINET_DETAIL.entity';
import { FireFceDetailKeyDto } from './dto/fire-fce-key.dto';
import { FireFceHeadKeyDto } from './dto/fire-fce-key.dto';
import { CreateFireFceCabinetDetailDto, UpdateFireFceCabinetDetailDto, SearchFireFceCabinetDetailDto } from './dto/fire-fce-cabinet-detail.dto';
import { FireFceCabinetDetailRepository } from './fire-fce-cabinet-detail.repository';
import { entityData, requireChanges, requireSearchValues, validateDto } from '../fire_checksheet/fire-checksheet.utils';
import { checkOperation } from '../fire/fire-check.utils';

@Injectable()
export class FireFceCabinetDetailService {
    constructor(private readonly repository: FireFceCabinetDetailRepository) {}

    async search(input: SearchFireFceCabinetDetailDto) {
        const { page, limit, ...filters } = await validateDto(SearchFireFceCabinetDetailDto, input);
        requireSearchValues(filters);
        return checkOperation(() => this.repository.search(entityData(filters, ['CHECK_DATE']), page, limit));
    }

    async findOne(input: FireFceDetailKeyDto) {
        const key = await validateDto(FireFceDetailKeyDto, input);
        const row = await checkOperation(() => this.repository.findOne(key));
        if (!row) throw new NotFoundException('FIRE_FCE_CABINET_DETAIL_NOT_FOUND');
        return row;
    }

    async create(input: CreateFireFceCabinetDetailDto) {
        const data = await validateDto(CreateFireFceCabinetDetailDto, input);
        const key = await validateDto(FireFceDetailKeyDto, data);
        return checkOperation(async () => {
            const head = await this.repository.findHead(await validateDto(FireFceHeadKeyDto, key));
            if (!head || head.TYPE_ID !== 3) throw new ConflictException('FIRE_FCE_FORM_TYPE_MISMATCH');
            await this.repository.insert(entityData<FireFceCabinetDetail>(data, ['CHECK_DATE']));
            return this.findOne(key);
        }, 'FIRE_FCE_DUPLICATE_RECORD');
    }

    async update(input: FireFceDetailKeyDto, body: UpdateFireFceCabinetDetailDto) {
        const key = await validateDto(FireFceDetailKeyDto, input);
        const data = await validateDto(UpdateFireFceCabinetDetailDto, body);
        requireChanges(data);
        const result = await checkOperation(() => this.repository.update(key, entityData(data, ['CHECK_DATE'])));
        if (!result.affected) throw new NotFoundException('FIRE_FCE_CABINET_DETAIL_NOT_FOUND');
        return this.findOne(key);
    }

    async remove(input: FireFceDetailKeyDto) {
        const key = await validateDto(FireFceDetailKeyDto, input);
        const result = await checkOperation(() => this.repository.delete(key));
        if (!result.affected) throw new NotFoundException('FIRE_FCE_CABINET_DETAIL_NOT_FOUND');
        return { message: 'FIRE_FCE_CABINET_DETAIL_DELETED', ...key };
    }
}
