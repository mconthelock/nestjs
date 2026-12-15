import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { FireCsColumnMapMst } from 'src/common/Entities/gpreport/table/FIRE_CS_COLUMN_MAP_MST.entity';
import { FireCsColumnMapMstRepository } from './fire-cs-column-map-mst.repository';
import { FireCsColumnMapMstKeyDto } from './dto/fire-checksheet-key.dto';
import { CreateFireCsColumnMapMstDto } from './dto/create-fire-cs-column-map-mst.dto';
import { UpdateFireCsColumnMapMstDto } from './dto/update-fire-cs-column-map-mst.dto';
import { SearchFireCsColumnMapMstDto } from './dto/search-fire-cs-column-map-mst.dto';
import { database, entityData, requireChanges, requireSearchValues, validateDto } from './fire-checksheet.utils';

@Injectable()
export class FireCsColumnMapMstService {
    constructor(private readonly repository: FireCsColumnMapMstRepository) {}

    async search(input: SearchFireCsColumnMapMstDto) {
        const query = await validateDto(SearchFireCsColumnMapMstDto, input);
        requireSearchValues(query);
        return database(() => this.repository.search(query));
    }

    async findOne(input: FireCsColumnMapMstKeyDto) {
        const key = await validateDto(FireCsColumnMapMstKeyDto, input);
        const record = await database(() => this.repository.findOne(key));
        if (!record) throw new NotFoundException('FIRE_CS_COLUMN_MAP_MST_NOT_FOUND');
        return record;
    }

    async create(input: CreateFireCsColumnMapMstDto) {
        const dto = await validateDto(CreateFireCsColumnMapMstDto, input);
        this.validateState(dto);
        return database(() => this.repository.create(entityData<FireCsColumnMapMst>(dto, [])));
    }

    async update(input: FireCsColumnMapMstKeyDto, body: UpdateFireCsColumnMapMstDto) {
        const key = await validateDto(FireCsColumnMapMstKeyDto, input);
        const patch = await validateDto(UpdateFireCsColumnMapMstDto, body);
        requireChanges(patch);
        const current = await this.findOne(key);
        const merged = await validateDto(CreateFireCsColumnMapMstDto, { ...current, ...patch } as unknown as CreateFireCsColumnMapMstDto);
        this.validateState(merged);
        const result = await database(() => this.repository.update(key, entityData<Partial<FireCsColumnMapMst>>(patch, [])));
        if (!result.affected) throw new NotFoundException('FIRE_CS_COLUMN_MAP_MST_NOT_FOUND');
        return this.findOne(key);
    }

    async remove(input: FireCsColumnMapMstKeyDto) {
        const key = await validateDto(FireCsColumnMapMstKeyDto, input);
        const result = await database(() => this.repository.delete(key));
        if (!result.affected) throw new NotFoundException('FIRE_CS_COLUMN_MAP_MST_NOT_FOUND');
        return { message: 'FIRE_CS_COLUMN_MAP_MST_DELETED', ...key };
    }

    private validateState(data: CreateFireCsColumnMapMstDto) {
        if ((data.ITEM_ID != null) === (data.TARGET_FIELD != null)) {
            throw new BadRequestException('COLUMN_MAP_REQUIRES_EXACTLY_ONE_TARGET');
        }
    }
}
