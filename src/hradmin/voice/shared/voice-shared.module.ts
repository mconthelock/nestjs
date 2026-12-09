import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { MasterkeyModule } from 'src/hradmin/masterkey/masterkey.module';

import { VoiceEmployeeLookupService } from './voice-employee-lookup.service';
import { VoiceScoringService } from './voice-scoring.service';

import { AMECUSERALL } from 'src/common/Entities/amec/views/AMECUSERALL.entity';

@Module({
    imports: [MasterkeyModule, TypeOrmModule.forFeature([AMECUSERALL], 'mitsuConnection')],
    providers: [VoiceEmployeeLookupService, VoiceScoringService],
    exports: [MasterkeyModule, VoiceEmployeeLookupService, VoiceScoringService],
})
export class VoiceSharedModule {}
