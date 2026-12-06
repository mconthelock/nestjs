import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { VoiceSharedModule } from '../shared/voice-shared.module';
import { AdminEvaluationsController } from './admin-evaluations.controller';
import { AssignmentsController } from './assignments.controller';
import {
    EvaluationsService,
    VOICE_EVALUATION_ENTITIES,
} from './evaluations.service';
import { OverviewResultsController } from './overview-results.controller';

@Module({
    imports: [
        TypeOrmModule.forFeature(VOICE_EVALUATION_ENTITIES, 'datacenterConnection'),
        VoiceSharedModule,
    ],
    controllers: [
        AdminEvaluationsController,
        AssignmentsController,
        OverviewResultsController,
    ],
    providers: [EvaluationsService],
    exports: [EvaluationsService],
})
export class EvaluationsModule {}
