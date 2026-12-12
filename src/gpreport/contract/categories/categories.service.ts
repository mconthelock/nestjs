import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { applyDynamicFilters } from 'src/common/helpers/query.helper';

import { CONTRACT_MST_TYPE } from 'src/common/Entities/gpreport/table/CONTRACT_MST_TYPE.entity';
import { CONTRACT_RECORD } from 'src/common/Entities/gpreport/table/CONTRACT_RECORD.entity';

import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';

@Injectable()
export class CategoriesService {
    constructor(
        @InjectRepository(CONTRACT_MST_TYPE, 'mitsuConnection')
        private readonly master: Repository<CONTRACT_MST_TYPE>,
        @InjectRepository(CONTRACT_RECORD, 'mitsuConnection')
        private readonly contractRecord: Repository<CONTRACT_RECORD>,
    ) {}

    async create(createCategoryDto: CreateCategoryDto, loginUser?: string) {
        const now = new Date();
        const entity = this.master.create({
            ...createCategoryDto,
            CREATED_BY: createCategoryDto.CREATED_BY ?? loginUser,
            CREATED_AT: createCategoryDto.CREATED_AT ?? now,
            UPDATED_BY: createCategoryDto.UPDATED_BY ?? loginUser,
            UPDATED_AT: createCategoryDto.UPDATED_AT ?? now,
        });
        return this.master.save(entity);
    }

    async findAll(filters?: Record<string, any>) {
        const qb = this.master
            .createQueryBuilder('category')
            .leftJoinAndSelect('category.creator', 'creator');
        if (filters && Object.keys(filters).length > 0) {
            await applyDynamicFilters(qb, filters, 'category');
        }
        return qb
            .orderBy('category.SORT_ORDER', 'ASC')
            .addOrderBy('category.TYPE_ID', 'DESC')
            .getMany();
    }

    async findOne(id: number) {
        const category = await this.master.findOne({ where: { TYPE_ID: id } });
        if (!category) {
            throw new NotFoundException(`Category #${id} not found`);
        }
        return category;
    }

    async update(id: number, updateCategoryDto: UpdateCategoryDto, loginUser?: string) {
        const category = await this.findOne(id);
        this.master.merge(category, {
            ...updateCategoryDto,
            UPDATED_BY: updateCategoryDto.UPDATED_BY ?? loginUser ?? category.UPDATED_BY,
            UPDATED_AT: updateCategoryDto.UPDATED_AT ?? new Date(),
        });
        return this.master.save(category);
    }

    async remove(id: number) {
        const category = await this.findOne(id);
        const usedCount = await this.contractRecord.count({
            where: { CONTRACT_TYPE_ID: id },
        });
        if (usedCount > 0) {
            throw new ConflictException(
                `Cannot delete category #${id} because it is referenced by ${usedCount} contract(s)`,
            );
        }
        return this.master.remove(category);
    }
}
