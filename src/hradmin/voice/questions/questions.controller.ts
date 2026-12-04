import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { QuestionsService } from './questions.service';
import { CreateQuestionDto } from './dto/create-question.dto';
import { UpdateQuestionDto } from './dto/update-question.dto';

@Controller('voice/questions')
export class QuestionsController {
    constructor(private readonly qus: QuestionsService) {}

    @Get()
    findAll() {
        return this.qus.findAll();
    }

    @Post()
    create(@Body() createQuestionDto: CreateQuestionDto) {
        return this.qus.create(createQuestionDto);
    }

    @Get(':id')
    findOne(@Param('id') id: string) {
        return this.qus.findOne(+id);
    }

    @Patch(':id')
    update(@Param('id') id: string, @Body() updateQuestionDto: UpdateQuestionDto) {
        return this.qus.update(+id, updateQuestionDto);
    }

    @Delete(':id')
    remove(@Param('id') id: string) {
        return this.qus.remove(+id);
    }
}
