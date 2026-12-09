import {
    Body,
    Controller,
    Delete,
    Get,
    HttpCode,
    HttpStatus,
    Param,
    ParseIntPipe,
    Patch,
    Post,
    Put,
    Query,
    Req,
} from '@nestjs/common';

import { BulkImportQuestionsDto } from './dto/bulk-import-questions.dto';
import { CreateQuestionDto } from './dto/create-question.dto';
import { ReorderQuestionDto } from './dto/reorder-question.dto';
import { UpdateQuestionDto } from './dto/update-question.dto';
import { QuestionsService } from './questions.service';

@Controller('voice/questions')
export class QuestionsController {
    constructor(private readonly qus: QuestionsService) {}

    @Get()
    findAll(@Query('category_id') categoryId?: string) {
        const parsedCategoryId =
            categoryId !== undefined && categoryId !== ''
                ? Number(categoryId)
                : undefined;
        return this.qus.findAll(parsedCategoryId);
    }

    @Post('bulk-import')
    @HttpCode(HttpStatus.CREATED)
    bulkImport(@Body() dto: BulkImportQuestionsDto, @Req() req?: any) {
        return this.qus.bulkImport(dto, this.extractActor(req));
    }

    @Post()
    @HttpCode(HttpStatus.CREATED)
    create(@Body() createQuestionDto: CreateQuestionDto, @Req() req?: any) {
        return this.qus.create(createQuestionDto, this.extractActor(req));
    }

    @Get(':id')
    findOne(@Param('id', ParseIntPipe) id: number) {
        return this.qus.findOne(id);
    }

    @Put(':id')
    update(
        @Param('id', ParseIntPipe) id: number,
        @Body() updateQuestionDto: UpdateQuestionDto,
        @Req() req?: any,
    ) {
        return this.qus.update(id, updateQuestionDto, this.extractActor(req));
    }

    @Patch(':id/reorder')
    reorder(
        @Param('id', ParseIntPipe) id: number,
        @Body() reorderDto: ReorderQuestionDto,
        @Req() req?: any,
    ) {
        return this.qus.reorder(id, reorderDto, this.extractActor(req));
    }

    @Delete(':id')
    remove(@Param('id', ParseIntPipe) id: number) {
        return this.qus.remove(id);
    }

    private extractActor(req?: any): string | undefined {
        const user = req?.user;
        return (
            user?.SEMPNO ||
            user?.empno ||
            user?.username ||
            user?.id ||
            (typeof req?.headers?.['x-user-id'] === 'string'
                ? req.headers['x-user-id']
                : undefined)
        );
    }
}
