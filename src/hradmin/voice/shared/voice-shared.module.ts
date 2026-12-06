import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AMECUSERALL } from 'src/common/Entities/amec/views/AMECUSERALL.entity';
import { HrAdminSharedModule } from 'src/hradmin/shared/hradmin-shared.module';

import { VoiceConnectionService } from './voice-connection.service';
import { VoiceEmployeeLookupService } from './voice-employee-lookup.service';
import { VoiceScoringService } from './voice-scoring.service';

@Module({
    imports: [
        HrAdminSharedModule,
        TypeOrmModule.forFeature([AMECUSERALL], 'mitsuConnection'),
    ],
    providers: [
        VoiceConnectionService,
        VoiceEmployeeLookupService,
        VoiceScoringService,
    ],
    exports: [
        HrAdminSharedModule,
        VoiceConnectionService,
        VoiceEmployeeLookupService,
        VoiceScoringService,
    ],
})
export class VoiceSharedModule {}
