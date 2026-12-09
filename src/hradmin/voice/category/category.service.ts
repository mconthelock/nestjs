import { Repository } from 'typeorm';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';

import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';

import { VOICE_CATEGORIES } from 'src/common/Entities/hradmin/table/VOICE_CATEGORIES.entity';
import { resolveVoiceActor } from '../shared/voice-audit.util';

@Injectable()
export class CategoryService {
    constructor(
        @InjectRepository(VOICE_CATEGORIES, 'datacenterConnection')
        private readonly db: Repository<VOICE_CATEGORIES>,
    ) {}

    findAll() {
        return this.db.find();
    }

    create(data: CreateCategoryDto, actor?: string) {
        const now = new Date();
        const createdBy = resolveVoiceActor(data.CREATED_BY, actor);
        const updatedBy = resolveVoiceActor(data.UPDATED_BY, actor, createdBy);
        return this.db.save({
            ...data,
            CREATED_BY: createdBy,
            CREATED_AT: data.CREATED_AT ?? now,
            UPDATED_BY: updatedBy,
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

    async update(id: number, updateCategoryDto: UpdateCategoryDto, actor?: string) {
        const existing = await this.db.findOneBy({ CATEGORY_ID: id });
        if (!existing) {
            throw new NotFoundException(`Category #${id} not found`);
        }

        await this.db.update(
            { CATEGORY_ID: id },
            {
                ...updateCategoryDto,
                UPDATED_BY: resolveVoiceActor(
                    updateCategoryDto.UPDATED_BY,
                    actor,
                    existing.UPDATED_BY,
                ),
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
