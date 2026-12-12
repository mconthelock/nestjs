import {
    Controller,
    Get,
    Post,
    Body,
    Patch,
    Param,
    Delete,
    Req,
    UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { CategoriesService } from './categories.service';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';

@UseGuards(AuthGuard('jwt'))
@Controller('contract/categories')
export class CategoriesController {
    constructor(private readonly categoriesService: CategoriesService) {}

    private getLoginUser(req: any): string | undefined {
        return req?.user?.userid ?? req?.user?.user?.users;
    }

    @Post()
    create(@Body() createCategoryDto: CreateCategoryDto, @Req() req: any) {
        return this.categoriesService.create(createCategoryDto, this.getLoginUser(req));
    }

    @Get()
    findAll() {
        return this.categoriesService.findAll();
    }

    @Get(':id')
    findOne(@Param('id') id: string) {
        return this.categoriesService.findOne(+id);
    }

    @Patch(':id')
    update(@Param('id') id: string, @Body() updateCategoryDto: UpdateCategoryDto, @Req() req: any) {
        return this.categoriesService.update(+id, updateCategoryDto, this.getLoginUser(req));
    }

    @Delete(':id')
    remove(@Param('id') id: string) {
        return this.categoriesService.remove(+id);
    }
}
