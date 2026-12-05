import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { VOICE_EVALUATION_FORMS } from 'src/common/Entities/hradmin/table/VOICE_EVALUATION_FORMS.entity';
import { VOICE_FORM_ITEMS } from 'src/common/Entities/hradmin/table/VOICE_FORM_ITEMS.entity';
import { VOICE_POSITION_CONFIGS } from 'src/common/Entities/hradmin/table/VOICE_POSITION_CONFIGS.entity';
import { VOICE_QUESTIONS } from 'src/common/Entities/hradmin/table/VOICE_QUESTIONS.entity';

import { FormsController } from './forms.controller';
import { FormsService } from './forms.service';

@Module({
    imports: [
        TypeOrmModule.forFeature(
            [
                VOICE_EVALUATION_FORMS,
                VOICE_FORM_ITEMS,
                VOICE_POSITION_CONFIGS,
                VOICE_QUESTIONS,
            ],
            'datacenterConnection',
        ),
    ],
    controllers: [FormsController],
    providers: [FormsService],
})
export class FormsModule {}
