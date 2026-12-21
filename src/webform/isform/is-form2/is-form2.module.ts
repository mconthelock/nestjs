import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { IsForm2Service } from './is-form2.service';
import { IsForm2Controller } from './is-form2.controller';
import { IsForm2Repository } from './is-form2.repository';

import { ISFORM2_REQUEST } from 'src/common/Entities/webform/table/ISFORM2_REQUEST.entity';
import { ISFORM2_PREDRAFT } from 'src/common/Entities/webform/table/ISFORM2_PREDRAFT.entity';
import { ISFORM2_MEETING } from 'src/common/Entities/webform/table/ISFORM2_MEETING.entity';
import { ISDEV_REQUEST } from 'src/common/Entities/webform/table/ISDEV_REQUEST.entity';
import { ISDEV_DEVELOPER } from 'src/common/Entities/webform/table/ISDEV_DEVELOPER.entity';
import { FORMMST } from 'src/common/Entities/webform/table/FORMMST.entity';
import { IS_FILE } from 'src/common/Entities/webform/table/IS_FILE.entity';

import { FormModule } from 'src/webform/form/form.module';
import { FlowModule } from 'src/webform/flow/flow.module';
import { FormLinkModule } from 'src/webform/form-link/form-link.module';
import { HandleFileFormModule } from 'src/webform/handle-file-form/handle-file-form.module';
import { IsForm3Module } from '../is-form3/is-form3.module';

@Module({
    imports: [
        TypeOrmModule.forFeature(
            [
                ISFORM2_REQUEST,
                ISFORM2_PREDRAFT,
                ISFORM2_MEETING,
                ISDEV_REQUEST,
                ISDEV_DEVELOPER,
                FORMMST,
                IS_FILE,
            ],
            'mitsuConnection',
        ),
        FormModule,
        FlowModule,
        FormLinkModule,
        HandleFileFormModule,
        IsForm3Module,
    ],
    controllers: [IsForm2Controller],
    providers: [IsForm2Service, IsForm2Repository],
    exports: [IsForm2Service],
})
export class IsForm2Module {}
