import { Injectable } from '@nestjs/common';
import { Repository } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import { CreateQuestionDto } from './dto/create-question.dto';
import { UpdateQuestionDto } from './dto/update-question.dto';
import { VOICE_QUESTIONS } from 'src/common/Entities/hradmin/table/VOICE_QUESTIONS.entity';

@Injectable()
export class QuestionsService {
    constructor(
        @InjectRepository(VOICE_QUESTIONS, 'datacenterConnection')
        private readonly db: Repository<VOICE_QUESTIONS>,
    ) {}

    findAll() {
        return this.db.find();
    }

    create(createQuestionDto: CreateQuestionDto) {
        return 'This action adds a new question';
    }

    findOne(id: number) {
        return `This action returns a #${id} question`;
    }

    update(id: number, updateQuestionDto: UpdateQuestionDto) {
        return `This action updates a #${id} question`;
    }

    remove(id: number) {
        return `This action removes a #${id} question`;
    }
}
