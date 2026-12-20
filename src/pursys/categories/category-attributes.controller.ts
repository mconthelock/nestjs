import {
    Body,
    Controller,
    Delete,
    Get,
    Param,
    ParseIntPipe,
    Patch,
    Post,
} from '@nestjs/common';
import { CategoryAttributesService } from './category-attributes.service';
import { CreateCategoryAttributeDto } from './dto/create-category-attribute.dto';
import { UpdateCategoryAttributeDto } from './dto/update-category-attribute.dto';

@Controller('pursys/categories')
export class CategoryAttributesController {
    constructor(private readonly attributesService: CategoryAttributesService) {}

    @Get('attribute-functions')
    listRegisteredFunctions() {
        return this.attributesService.listRegisteredFunctions();
    }

    @Get(':id/attributes')
    findByCategory(@Param('id', ParseIntPipe) id: number) {
        return this.attributesService.findByCategory(id);
    }

    @Get(':id/attributes/resolved')
    getResolvedAttributes(@Param('id', ParseIntPipe) id: number) {
        return this.attributesService.getResolvedAttributes(id);
    }

    @Post(':id/attributes')
    create(
        @Param('id', ParseIntPipe) id: number,
        @Body() dto: CreateCategoryAttributeDto,
    ) {
        return this.attributesService.create(id, dto);
    }

    @Patch('attributes/:attributeId')
    update(
        @Param('attributeId', ParseIntPipe) attributeId: number,
        @Body() dto: UpdateCategoryAttributeDto,
    ) {
        return this.attributesService.update(attributeId, dto);
    }

    @Delete('attributes/:attributeId')
    remove(@Param('attributeId', ParseIntPipe) attributeId: number) {
        return this.attributesService.remove(attributeId);
    }
}
