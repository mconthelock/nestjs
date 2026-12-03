import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { FireFceFdcDetail } from 'src/common/Entities/gpreport/table/FIRE_FCE_FDC_DETAIL.entity';
import { FireFceDetailKeyDto } from './dto/fire-fce-key.dto';
import { FireFceHeadKeyDto } from './dto/fire-fce-key.dto';
import { CreateFireFceFdcDetailDto, UpdateFireFceFdcDetailDto, SearchFireFceFdcDetailDto } from './dto/fire-fce-fdc-detail.dto';
import { FireFceFdcDetailRepository } from './fire-fce-fdc-detail.repository';
import { entityData, requireChanges, requireSearchValues, validateDto } from '../fire_checksheet/fire-checksheet.utils';
import { checkOperation } from '../fire/fire-check.utils';

@Injectable()
export class FireFceFdcDetailService {
    constructor(private readonly repository: FireFceFdcDetailRepository) {}

    async search(input: SearchFireFceFdcDetailDto) {
        const { page, limit, ...filters } = await validateDto(SearchFireFceFdcDetailDto, input);
        requireSearchValues(filters);
        return checkOperation(() => this.repository.search(entityData(filters, ['CHECK_DATE']), page, limit));
    }

    async findOne(input: FireFceDetailKeyDto) {
        const key = await validateDto(FireFceDetailKeyDto, input);
        const row = await checkOperation(() => this.repository.findOne(key));
        if (!row) throw new NotFoundException('FIRE_FCE_FDC_DETAIL_NOT_FOUND');
        return row;
    }

    async create(input: CreateFireFceFdcDetailDto) {
        const data = await validateDto(CreateFireFceFdcDetailDto, input);
        const key = await validateDto(FireFceDetailKeyDto, data);
        return checkOperation(async () => {
            const head = await this.repository.findHead(await validateDto(FireFceHeadKeyDto, key));
            if (!head || head.TYPE_ID !== 2) throw new ConflictException('FIRE_FCE_FORM_TYPE_MISMATCH');
            await this.repository.insert(entityData<FireFceFdcDetail>(data, ['CHECK_DATE']));
            return this.findOne(key);
        }, 'FIRE_FCE_DUPLICATE_RECORD');
    }

    async update(input: FireFceDetailKeyDto, body: UpdateFireFceFdcDetailDto) {
        const key = await validateDto(FireFceDetailKeyDto, input);
        const data = await validateDto(UpdateFireFceFdcDetailDto, body);
        requireChanges(data);
        const result = await checkOperation(() => this.repository.update(key, entityData(data, ['CHECK_DATE'])));
        if (!result.affected) throw new NotFoundException('FIRE_FCE_FDC_DETAIL_NOT_FOUND');
        return this.findOne(key);
    }

    async remove(input: FireFceDetailKeyDto) {
        const key = await validateDto(FireFceDetailKeyDto, input);
        const result = await checkOperation(() => this.repository.delete(key));
        if (!result.affected) throw new NotFoundException('FIRE_FCE_FDC_DETAIL_NOT_FOUND');
        return { message: 'FIRE_FCE_FDC_DETAIL_DELETED', ...key };
    }
}
