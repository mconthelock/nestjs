import { Module } from '@nestjs/common';

import { VoiceSharedModule } from '../shared/voice-shared.module';
import { EvaluateesController } from './evaluatees.controller';
import { EvaluateesService } from './evaluatees.service';

@Module({
    imports: [VoiceSharedModule],
    controllers: [EvaluateesController],
    providers: [EvaluateesService],
    exports: [EvaluateesService],
})
export class EvaluateesModule {}
