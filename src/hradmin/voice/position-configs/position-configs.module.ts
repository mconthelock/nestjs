import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { VOICE_ASSIGNMENTS } from 'src/common/Entities/hradmin/table/VOICE_ASSIGNMENTS.entity';
import { VOICE_EVALUATION_FORMS } from 'src/common/Entities/hradmin/table/VOICE_EVALUATION_FORMS.entity';
import { VOICE_FORM_ITEMS } from 'src/common/Entities/hradmin/table/VOICE_FORM_ITEMS.entity';
import { VOICE_PERIOD_EVALUATEES } from 'src/common/Entities/hradmin/table/VOICE_PERIOD_EVALUATEES.entity';
import { VOICE_POSITION_CONFIGS } from 'src/common/Entities/hradmin/table/VOICE_POSITION_CONFIGS.entity';

import { PositionConfigsController } from './position-configs.controller';
import { PositionConfigsService } from './position-configs.service';

@Module({
    imports: [
        TypeOrmModule.forFeature(
            [
                VOICE_POSITION_CONFIGS,
                VOICE_EVALUATION_FORMS,
                VOICE_FORM_ITEMS,
                VOICE_ASSIGNMENTS,
                VOICE_PERIOD_EVALUATEES,
            ],
            'datacenterConnection',
        ),
    ],
    controllers: [PositionConfigsController],
    providers: [PositionConfigsService],
    exports: [PositionConfigsService],
})
export class PositionConfigsModule {}
