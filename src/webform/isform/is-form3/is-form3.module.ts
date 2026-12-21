import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { IsForm3Service } from './is-form3.service';
import { IsForm3Controller } from './is-form3.controller';
import { IsForm3Repository } from './is-form3.repository';

import { ISFORM3_REQUEST } from 'src/common/Entities/webform/table/ISFORM3_REQUEST.entity';
import { ISFORM3_SCHEDULE } from 'src/common/Entities/webform/table/ISFORM3_SCHEDULE.entity';
import { ISFORM3_PREDRAFT } from 'src/common/Entities/webform/table/ISFORM3_PREDRAFT.entity';
import { ISDEV_REQUEST } from 'src/common/Entities/webform/table/ISDEV_REQUEST.entity';
import { ISDEV_DEVELOPER } from 'src/common/Entities/webform/table/ISDEV_DEVELOPER.entity';
import { FORMMST } from 'src/common/Entities/webform/table/FORMMST.entity';

import { FormModule } from 'src/webform/form/form.module';
import { FlowModule } from 'src/webform/flow/flow.module';
import { FormLinkModule } from 'src/webform/form-link/form-link.module';

@Module({
    imports: [
        TypeOrmModule.forFeature(
            [
                ISFORM3_REQUEST,
                ISFORM3_SCHEDULE,
                ISFORM3_PREDRAFT,
                ISDEV_REQUEST,
                ISDEV_DEVELOPER,
                FORMMST,
            ],
            'mitsuConnection',
        ),
        FormModule,
        FlowModule,
        FormLinkModule,
    ],
    controllers: [IsForm3Controller],
    providers: [IsForm3Service, IsForm3Repository],
    exports: [IsForm3Service],
})
export class IsForm3Module {}
