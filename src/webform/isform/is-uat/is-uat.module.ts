import { forwardRef, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { IsUatController } from './is-uat.controller';
import { IsUatService } from './is-uat.service';
import { IsUatRepository } from './is-uat.repository';

import { ISUAT_REQUEST } from 'src/common/Entities/webform/table/ISUAT_REQUEST.entity';
import { ISUAT_TESTER } from 'src/common/Entities/webform/table/ISUAT_TESTER.entity';
import { ISUAT_CHECKSHEET } from 'src/common/Entities/webform/table/ISUAT_CHECKSHEET.entity';
import { ISUAT_CHECKSHEET_RESULT } from 'src/common/Entities/webform/table/ISUAT_CHECKSHEET_RESULT.entity';
import { ISDEV_REQUEST } from 'src/common/Entities/webform/table/ISDEV_REQUEST.entity';
import { ISDEV_DEVELOPER } from 'src/common/Entities/webform/table/ISDEV_DEVELOPER.entity';
import { FORMMST } from 'src/common/Entities/webform/table/FORMMST.entity';
import { FORM } from 'src/common/Entities/webform/table/FORM.entity';
import { FLOW } from 'src/common/Entities/webform/table/FLOW.entity';
import { IS_FILE } from 'src/common/Entities/webform/table/IS_FILE.entity';
import { User } from 'src/common/Entities/amec/views/user.entity';

import { FormModule } from 'src/webform/form/form.module';
import { FlowModule } from 'src/webform/flow/flow.module';
import { RepModule } from 'src/webform/rep/rep.module';
import { FormLinkModule } from 'src/webform/form-link/form-link.module';
import { HandleFileFormModule } from 'src/webform/handle-file-form/handle-file-form.module';
import { IsDevModule } from '../is-dev/is-dev.module';

@Module({
    imports: [
        TypeOrmModule.forFeature(
            [
                ISUAT_REQUEST,
                ISUAT_TESTER,
                ISUAT_CHECKSHEET,
                ISUAT_CHECKSHEET_RESULT,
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
        RepModule,
        FormLinkModule,
        HandleFileFormModule,
        forwardRef(() => IsDevModule),
    ],
    controllers: [IsUatController],
    providers: [IsUatService, IsUatRepository],
    exports: [IsUatService],
})
export class IsUatModule {}
