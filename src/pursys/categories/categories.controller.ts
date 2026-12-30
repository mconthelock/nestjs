import {
    Body,
    Controller,
    Delete,
    Get,
    Param,
    ParseIntPipe,
    Patch,
    Post,
    Query,
} from '@nestjs/common';
import { normalizeCategoryOwners } from 'src/common/Entities/pursys/table/CATEGORIES.entity';
import { CategoriesService } from './categories.service';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';

@Controller('pursys/categories')
export class CategoriesController {
    constructor(private readonly categoriesService: CategoriesService) {}

    @Get()
    findAll(@Query('ownerCodes') ownerCodes?: string) {
        return this.categoriesService.findAll(normalizeCategoryOwners(ownerCodes));
    }

    @Get('tree')
    getTree(@Query('ownerCodes') ownerCodes?: string) {
        return this.categoriesService.getTree(normalizeCategoryOwners(ownerCodes));
    }

    @Get(':id')
    findOne(@Param('id', ParseIntPipe) id: number) {
        return this.categoriesService.findOne(id);
    }

    @Get(':id/descendants')
    getDescendantIds(@Param('id', ParseIntPipe) id: number) {
        return this.categoriesService.getDescendantIds(id);
    }

    @Post()
    create(@Body() dto: CreateCategoryDto) {
        return this.categoriesService.create(dto);
    }

    @Patch(':id')
    update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateCategoryDto) {
        return this.categoriesService.update(id, dto);
    }

    @Delete(':id')
    remove(@Param('id', ParseIntPipe) id: number, @Query('force') force?: string) {
        return this.categoriesService.remove(id, force === 'true' || force === '1');
    }
}
