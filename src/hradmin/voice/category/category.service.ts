import { Repository } from 'typeorm';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';

import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';

import { VOICE_CATEGORIES } from 'src/common/Entities/hradmin/table/VOICE_CATEGORIES.entity';

@Injectable()
export class CategoryService {
    constructor(
        @InjectRepository(VOICE_CATEGORIES, 'datacenterConnection')
        private readonly db: Repository<VOICE_CATEGORIES>,
    ) {}

    findAll() {
        return this.db.find();
    }

    create(data: CreateCategoryDto) {
        const now = new Date();
        return this.db.save({
            ...data,
            CREATED_AT: data.CREATED_AT ?? now,
            UPDATED_AT: data.UPDATED_AT ?? now,
        });
    }

    async findOne(id: number) {
        const category = await this.db.findOneBy({ CATEGORY_ID: id });
        if (!category) {
            throw new NotFoundException(`Category #${id} not found`);
        }
        return category;
    }

    async update(id: number, updateCategoryDto: UpdateCategoryDto) {
        const existing = await this.db.findOneBy({ CATEGORY_ID: id });
        if (!existing) {
            throw new NotFoundException(`Category #${id} not found`);
        }

        await this.db.update(
            { CATEGORY_ID: id },
            {
                ...updateCategoryDto,
                UPDATED_AT: updateCategoryDto.UPDATED_AT ?? new Date(),
            },
        );

        return this.db.findOneBy({ CATEGORY_ID: id });
    }

    async remove(id: number) {
        const existing = await this.db.findOneBy({ CATEGORY_ID: id });
        if (!existing) {
            throw new NotFoundException(`Category #${id} not found`);
        }

        const childCount = await this.db.countBy({ PARENT_ID: id });
        if (childCount > 0) {
            throw new BadRequestException(
                `Cannot delete category #${id} because it has ${childCount} child categor${childCount === 1 ? 'y' : 'ies'}`,
            );
        }

        return this.db.remove(existing);
    }
}
