import { Injectable, NotFoundException } from '@nestjs/common';
import { SectionRepository } from '../repository/section.repository';
import { UpdateChemicalSectionDto } from '../dto/update-chemical-section.dto';
import { RevService } from './rev.service';
import { FindOneSectionDto, FindSectionDto } from '../dto/section.dto';
@Injectable()
export class SectionService {
    constructor(
        private readonly repo: SectionRepository,
        private readonly revService: RevService,
    ) {}

    async update(dto: UpdateChemicalSectionDto) {
        try {
            const { AMEC_SDS_ID, OWNERCODE, ...data } = dto;
            const condition = {
                AMEC_SDS_ID: dto.AMEC_SDS_ID,
                OWNERCODE: dto.OWNERCODE,
            };
            await this.repo.update(condition, data);
            const revResult = await this.revService.updateRevision(
                dto.OWNERCODE,
            );
            return {
                status: true,
                message: 'Update Chemical Section Successfully',
                revision: revResult.data,
            };
        } catch (error) {
            throw error;
        }
    }

    async findOne(dto: FindOneSectionDto) {
        try {
            const { AMEC_SDS_ID, OWNERCODE } = dto;
            const condition = {
                AMEC_SDS_ID,
                OWNERCODE,
            };
            const res = await this.repo.findOne(condition);
            if (!res) {
                throw new NotFoundException('Chemical List Not Found');
            }
            return {
                status: true,
                message: `Chemical found`,
                data: res,
            };
        } catch (error) {
            throw error;
        }
    }

    async find(dto: FindSectionDto, active?: boolean) {
        try {
            const { AMEC_SDS_ID, OWNERCODE } = dto;
            const condition = {
                AMEC_SDS_ID,
                OWNERCODE,
            };
            const res = await this.repo.find(condition, active);
            if (!res || res.length === 0) {
                return {
                    status: false,
                    message: 'Chemical List Not Found',
                    data: [],
                };
            }
            return {
                status: true,
                message: `Chemical found`,
                data: res,
            };
        } catch (error) {
            throw error;
        }
    }
}
