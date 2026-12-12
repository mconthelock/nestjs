import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { applyDynamicFilters } from 'src/common/helpers/query.helper';

import { CONTRACT_MST_PARTY } from 'src/common/Entities/gpreport/table/CONTRACT_MST_PARTY.entity';
import { CONTRACT_RECORD } from 'src/common/Entities/gpreport/table/CONTRACT_RECORD.entity';

import { CreatePartyDto } from './dto/create-party.dto';
import { UpdatePartyDto } from './dto/update-party.dto';

@Injectable()
export class PartiesService {
    constructor(
        @InjectRepository(CONTRACT_MST_PARTY, 'mitsuConnection')
        private readonly party: Repository<CONTRACT_MST_PARTY>,
        @InjectRepository(CONTRACT_RECORD, 'mitsuConnection')
        private readonly contractRecord: Repository<CONTRACT_RECORD>,
    ) {}

    async create(createPartyDto: CreatePartyDto, loginUser?: string) {
        const now = new Date();
        const entity = this.party.create({
            ...createPartyDto,
            CREATED_BY: createPartyDto.CREATED_BY ?? loginUser,
            CREATED_AT: createPartyDto.CREATED_AT ?? now,
            UPDATED_BY: createPartyDto.UPDATED_BY ?? loginUser,
            UPDATED_AT: createPartyDto.UPDATED_AT ?? now,
        });
        return this.party.save(entity);
    }

    async findAll(filters?: Record<string, any>) {
        const qb = this.party
            .createQueryBuilder('party')
            .leftJoinAndSelect('party.creator', 'creator');
        if (filters && Object.keys(filters).length > 0) {
            await applyDynamicFilters(qb, filters, 'party');
        }
        return qb.orderBy('party.PARTY_ID', 'DESC').getMany();
    }

    async findOne(id: number) {
        const party = await this.party.findOne({ where: { PARTY_ID: id } });
        if (!party) {
            throw new NotFoundException(`Party #${id} not found`);
        }
        return party;
    }

    async update(id: number, updatePartyDto: UpdatePartyDto, loginUser?: string) {
        const party = await this.findOne(id);
        this.party.merge(party, {
            ...updatePartyDto,
            UPDATED_BY: updatePartyDto.UPDATED_BY ?? loginUser ?? party.UPDATED_BY,
            UPDATED_AT: updatePartyDto.UPDATED_AT ?? new Date(),
        });
        return this.party.save(party);
    }

    async remove(id: number) {
        const party = await this.findOne(id);
        const usedCount = await this.contractRecord.count({
            where: { PARTY_ID: id },
        });
        if (usedCount > 0) {
            throw new ConflictException(
                `Cannot delete party #${id} because it is referenced by ${usedCount} contract(s)`,
            );
        }
        return this.party.remove(party);
    }
}
