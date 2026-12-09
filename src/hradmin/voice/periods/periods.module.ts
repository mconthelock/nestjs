import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { VOICE_EVALUATION_PERIODS } from 'src/common/Entities/hradmin/table/VOICE_EVALUATION_PERIODS.entity';
import { VOICE_PERIOD_EVALUATEES } from 'src/common/Entities/hradmin/table/VOICE_PERIOD_EVALUATEES.entity';

import { PeriodsController } from './periods.controller';
import { PeriodsService } from './periods.service';

@Module({
    imports: [
        TypeOrmModule.forFeature(
            [VOICE_EVALUATION_PERIODS, VOICE_PERIOD_EVALUATEES],
            'datacenterConnection',
        ),
    ],
    controllers: [PeriodsController],
    providers: [PeriodsService],
})
export class PeriodsModule {}
