import { Controller, Get, Post, Put, Body, Param, Delete, Req } from '@nestjs/common';
import { CategoryService } from './category.service';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
import { extractVoiceAuditContext } from '../shared/voice-audit.util';

@Controller('voice/categories')
export class CategoryController {
    constructor(private readonly cate: CategoryService) {}

    @Get()
    findAll() {
        return this.cate.findAll();
    }

    @Get(':id')
    findOne(@Param('id') id: string) {
        return this.cate.findOne(+id);
    }

    @Post()
    create(@Body() data: CreateCategoryDto, @Req() req: any) {
        return this.cate.create(data, extractVoiceAuditContext(req).actor);
    }

    @Put(':id')
    update(@Param('id') id: string, @Body() data: UpdateCategoryDto, @Req() req: any) {
        return this.cate.update(+id, data, extractVoiceAuditContext(req).actor);
    }

    // @Patch(':id/reorder')
    // reorder(@Param('id') id: string, @Param('direction') direction: string) {
    //     return this.cate.update(+id, direction);
    // }

    @Delete(':id')
    remove(@Param('id') id: string) {
        return this.cate.remove(+id);
    }
}
