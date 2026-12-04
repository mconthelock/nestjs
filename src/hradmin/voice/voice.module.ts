import { Module } from '@nestjs/common';
import { CategoryModule } from './category/category.module';
import { QuestionsModule } from './questions/questions.module';

@Module({
  imports: [CategoryModule, QuestionsModule]
})
export class VoiceModule {}
