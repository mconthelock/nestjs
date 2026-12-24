import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { IsSpecController } from './is-spec.controller';
import { IsSpecService } from './is-spec.service';
import { IsSpecRepository } from './is-spec.repository';

import { ISSPEC_REQUEST } from 'src/common/Entities/webform/table/ISSPEC_REQUEST.entity';
import { ISDEV_REQUEST } from 'src/common/Entities/webform/table/ISDEV_REQUEST.entity';
import { ISDEV_DEVELOPER } from 'src/common/Entities/webform/table/ISDEV_DEVELOPER.entity';
import { FORMMST } from 'src/common/Entities/webform/table/FORMMST.entity';
import { FORM } from 'src/common/Entities/webform/table/FORM.entity';
import { FLOW } from 'src/common/Entities/webform/table/FLOW.entity';
import { IS_FILE } from 'src/common/Entities/webform/table/IS_FILE.entity';
import { User } from 'src/common/Entities/amec/views/user.entity';

import { FormModule } from 'src/webform/form/form.module';
import { FlowModule } from 'src/webform/flow/flow.module';
import { FormLinkModule } from 'src/webform/form-link/form-link.module';
import { HandleFileFormModule } from 'src/webform/handle-file-form/handle-file-form.module';
import { ProgramModule } from 'src/docinv/program/program.module';

@Module({
    imports: [
        TypeOrmModule.forFeature(
            [
                ISSPEC_REQUEST,
                ISDEV_REQUEST,
                ISDEV_DEVELOPER,
                FORMMST,
                FORM,
                FLOW,
                IS_FILE,
                User,
            ],
            'mitsuConnection',
        ),
        FormModule,
        FlowModule,
        FormLinkModule,
        HandleFileFormModule,
        ProgramModule,
    ],
    controllers: [IsSpecController],
    providers: [IsSpecService, IsSpecRepository],
    exports: [IsSpecService],
})
export class IsSpecModule {}
