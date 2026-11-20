import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { FireCsFormHead } from 'src/common/Entities/gpreport/table/FIRE_CS_FORM_HEAD.entity';
import { FireCsFormHeadRepository } from './fire-cs-form-head.repository';
import { FireCsFormHeadKeyDto } from './dto/fire-checksheet-key.dto';
import { CreateFireCsFormHeadDto } from './dto/create-fire-cs-form-head.dto';
import { UpdateFireCsFormHeadDto } from './dto/update-fire-cs-form-head.dto';
import { SearchFireCsFormHeadDto } from './dto/search-fire-cs-form-head.dto';
import { database, entityData, requireChanges, requireSearchValues, validateDto } from './fire-checksheet.utils';

import { CreateFireCsFormDetailDto } from './dto/create-fire-cs-form-detail.dto';
import { CreateFireCsFormItemDto } from './dto/create-fire-cs-form-item.dto';
import { CreateFireCsFormResultDto } from './dto/create-fire-cs-form-result.dto';
import { FireCsFormDetail } from 'src/common/Entities/gpreport/table/FIRE_CS_FORM_DETAIL.entity';
import { FireCsFormItem } from 'src/common/Entities/gpreport/table/FIRE_CS_FORM_ITEM.entity';
import { FireCsFormResult } from 'src/common/Entities/gpreport/table/FIRE_CS_FORM_RESULT.entity';

export interface FireCsUploadInput {
    head: CreateFireCsFormHeadDto;
    details: CreateFireCsFormDetailDto[];
    items: CreateFireCsFormItemDto[];
    results: CreateFireCsFormResultDto[];
}

@Injectable()
export class FireCsFormHeadService {
    constructor(private readonly repository: FireCsFormHeadRepository) {}

    async upload(input: FireCsUploadInput) {
        let head: FireCsFormHead;
        try {
            if (!Array.isArray(input?.details) || !input.details.length || !Array.isArray(input.items) || !Array.isArray(input.results)) {
                throw new BadRequestException('ข้อมูล Checksheet ไม่ครบ');
            }
            head = entityData(await validateDto(CreateFireCsFormHeadDto, input.head));
            const key = await validateDto(FireCsFormHeadKeyDto, head);
            const details = await Promise.all(input.details.map(async row =>
                entityData<FireCsFormDetail>(await validateDto(CreateFireCsFormDetailDto, { ...row, ...key }), ['INSPECTED_AT']),
            ));
            const items = await Promise.all(input.items.map(async row =>
                entityData<FireCsFormItem>(await validateDto(CreateFireCsFormItemDto, { ...row, ...key })),
            ));
            const results = await Promise.all(input.results.map(async row =>
                entityData<FireCsFormResult>(await validateDto(CreateFireCsFormResultDto, { ...row, ...key, TYPE_ID: head.TYPE_ID })),
            ));
            const detailIds = new Set(details.map(row => row.DID));
            const itemIds = new Set(items.map(row => row.ITEM_ID));
            const period = head.FYEAR + '-' + head.FMONTH;
            if (details.some(row => row.INSPECTED_AT.toISOString().slice(0, 7) !== period || (!row.INSPECTOR_CODE && !row.INSPECTOR_NAME))
                || results.some(row => !detailIds.has(row.DID) || !itemIds.has(row.ITEM_ID))) {
                throw new BadRequestException('วันที่ตรวจหรือการอ้างอิงคำตอบไม่ตรงกับฟอร์ม');
            }
            return await database(() => this.repository.saveUpload(head, details, items, results));
        } catch (error) {
            if (error instanceof ConflictException && error.message === 'FIRE_CHECKSHEET_DUPLICATE_RECORD') {
                const existing = await database(() => this.repository.findPeriod(head));
                if (existing) return { status: 'SKIP', head: existing };
            }
            if (error instanceof BadRequestException || error instanceof ConflictException) {
                throw new BadRequestException('FIRE_CHECKSHEET_UPLOAD_REJECTED: ' + error.message);
            }
            throw error;
        }
    }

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
