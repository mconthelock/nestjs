import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { VOICE_CATEGORIES } from 'src/common/Entities/hradmin/table/VOICE_CATEGORIES.entity';
import { VOICE_FORM_ITEMS } from 'src/common/Entities/hradmin/table/VOICE_FORM_ITEMS.entity';
import { VOICE_QUESTION_SCALES } from 'src/common/Entities/hradmin/table/VOICE_QUESTION_SCALES.entity';
import { VOICE_QUESTION_TYPES } from 'src/common/Entities/hradmin/table/VOICE_QUESTION_TYPES.entity';
import { VOICE_QUESTIONS } from 'src/common/Entities/hradmin/table/VOICE_QUESTIONS.entity';

import { QuestionsController } from './questions.controller';
import { QuestionsService } from './questions.service';

@Module({
    imports: [
        TypeOrmModule.forFeature(
            [
                VOICE_QUESTIONS,
                VOICE_CATEGORIES,
                VOICE_QUESTION_TYPES,
                VOICE_QUESTION_SCALES,
                VOICE_FORM_ITEMS,
            ],
            'datacenterConnection',
        ),
    ],
    controllers: [QuestionsController],
    providers: [QuestionsService],
})
export class QuestionsModule {}
