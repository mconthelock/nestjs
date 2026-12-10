import { Injectable } from '@nestjs/common';
import {
    CreatePilineMaterialDto,
    PilineMaterialKeyDto,
    UpdatePilineMaterialDto,
} from './PILINE_MATERIAL_MST.dto';
import { PilineMaterialMstRepository } from './PILINE_MATERIAL_MST.repository';

@Injectable()
export class PilineMaterialMstService {
    constructor(private readonly repo: PilineMaterialMstRepository) {}

    findAll() {
        return this.repo.findAll();
    }

    create(dto: CreatePilineMaterialDto) {
        return this.repo.create({ ...dto, STATUS: dto.STATUS ?? '1' });
    }

    update(key: PilineMaterialKeyDto, dto: UpdatePilineMaterialDto) {
        return this.repo.update(key, dto);
    }

    remove(key: PilineMaterialKeyDto) {
        return this.repo.update(key, { STATUS: '0' });
    }
}
