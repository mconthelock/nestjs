import {
    Body,
    Controller,
    Get,
    Param,
    ParseIntPipe,
    Patch,
    Post,
    Query,
    Req,
    UseGuards,
} from '@nestjs/common';
import { UseTransaction } from 'src/common/decorator/transaction.decorator';
import {
    BudgetRole,
    BudgetRoles,
    BudgetRolesGuard,
    extractBudgetActor,
} from '../common/budget-rbac';
import { BudgetCategoriesService } from './budget-categories.service';
import { CreateBudgetMainTypeDto } from './dto/create-main-type.dto';
import { UpdateBudgetMainTypeDto } from './dto/update-main-type.dto';
import { CreateBudgetCategoryDto } from './dto/create-category.dto';
import { UpdateBudgetCategoryDto } from './dto/update-category.dto';
import { UpdateBudgetCategoryStatusDto } from './dto/update-category-status.dto';
import { CategoryTreeQueryDto } from './dto/category-tree-query.dto';

@Controller('budget')
@UseGuards(BudgetRolesGuard)
export class BudgetCategoriesController {
    constructor(private readonly service: BudgetCategoriesService) {}

    @Get('main-types')
    listMainTypes(@Query('includeInactive') includeInactive?: string) {
        return this.service.listMainTypes(
            includeInactive === 'true' || includeInactive === '1',
        );
    }

    @Post('main-types')
    @BudgetRoles(BudgetRole.ACCOUNTING)
    @UseTransaction('mitsuConnection')
    createMainType(@Body() dto: CreateBudgetMainTypeDto, @Req() req: any) {
        return this.service.createMainType(dto, extractBudgetActor(req));
    }

    @Patch('main-types/:code')
    @BudgetRoles(BudgetRole.ACCOUNTING)
    @UseTransaction('mitsuConnection')
    updateMainType(
        @Param('code') code: string,
        @Body() dto: UpdateBudgetMainTypeDto,
        @Req() req: any,
    ) {
        return this.service.updateMainType(code, dto, extractBudgetActor(req));
    }

    @Get('categories/tree')
    getCategoryTree(@Query() query: CategoryTreeQueryDto) {
        return this.service.getCategoryTree(query);
    }

    @Post('categories')
    @UseTransaction('mitsuConnection')
    createCategory(@Body() dto: CreateBudgetCategoryDto, @Req() req: any) {
        return this.service.createCategory(dto, extractBudgetActor(req));
    }

    @Patch('categories/:id')
    @UseTransaction('mitsuConnection')
    updateCategory(
        @Param('id', ParseIntPipe) id: number,
        @Body() dto: UpdateBudgetCategoryDto,
        @Req() req: any,
    ) {
        return this.service.updateCategory(id, dto, extractBudgetActor(req));
    }

    @Patch('categories/:id/status')
    @UseTransaction('mitsuConnection')
    updateCategoryStatus(
        @Param('id', ParseIntPipe) id: number,
        @Body() dto: UpdateBudgetCategoryStatusDto,
        @Req() req: any,
    ) {
        return this.service.updateCategoryStatus(
            id,
            dto,
            extractBudgetActor(req),
        );
    }
}
