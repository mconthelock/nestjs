import { Module } from '@nestjs/common';
import { CategoryModule } from './category/category.module';
import { EvaluateesModule } from './evaluatees/evaluatees.module';
import { EvaluationsModule } from './evaluations/evaluations.module';
import { FormsModule } from './forms/forms.module';
import { PeriodsModule } from './periods/periods.module';
import { PositionConfigsModule } from './position-configs/position-configs.module';
import { QuestionsModule } from './questions/questions.module';

@Module({
    imports: [
        CategoryModule,
        QuestionsModule,
        PositionConfigsModule,
        FormsModule,
        PeriodsModule,
        EvaluateesModule,
        EvaluationsModule,
    ],
})
export class VoiceModule {}
