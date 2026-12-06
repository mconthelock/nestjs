import { Module } from '@nestjs/common';

import { VoiceSharedModule } from '../shared/voice-shared.module';
import { AdminEvaluationsController } from './admin-evaluations.controller';
import { EvaluationsService } from './evaluations.service';
import { OverviewResultsController } from './overview-results.controller';

@Module({
    imports: [VoiceSharedModule],
    controllers: [AdminEvaluationsController, OverviewResultsController],
    providers: [EvaluationsService],
    exports: [EvaluationsService],
})
export class EvaluationsModule {}
