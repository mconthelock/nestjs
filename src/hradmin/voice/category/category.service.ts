import { Repository } from 'typeorm';
import { Injectable } from '@nestjs/common';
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
        return this.db.save(data);
    }

    findOne(id: number) {
        return `This action returns a #${id} category`;
    }

    update(id: number, updateCategoryDto: UpdateCategoryDto) {
        return `This action updates a #${id} category`;
    }

    remove(id: number) {
        return `This action removes a #${id} category`;
    }
}
