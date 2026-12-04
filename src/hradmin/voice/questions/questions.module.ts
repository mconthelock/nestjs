import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { QuestionsService } from './questions.service';
import { QuestionsController } from './questions.controller';
import { VOICE_QUESTIONS } from 'src/common/Entities/hradmin/table/VOICE_QUESTIONS.entity';

@Module({
    imports: [TypeOrmModule.forFeature([VOICE_QUESTIONS], 'datacenterConnection')],
    controllers: [QuestionsController],
    providers: [QuestionsService],
})
export class QuestionsModule {}
