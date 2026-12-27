import { forwardRef, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { IsDevService } from './is-dev.service';
import { IsDevReportService } from './is-dev-report.service';
import { IsDevGatesService } from './is-dev-gates.service';
import { IsDevController } from './is-dev.controller';
import { ISDEV_DEVELOPER } from 'src/common/Entities/webform/table/ISDEV_DEVELOPER.entity';
import { ISDEV_OBJECTIVE } from 'src/common/Entities/webform/table/ISDEV_OBJECTIVE.entity';
import { IS_DEVICEMST } from 'src/common/Entities/webform/table/IS_DEVICEMST.entity';
import { LABORCOST } from 'src/common/Entities/webform/table/LABORCOST.entity';
import { ISDEV_REQUEST } from 'src/common/Entities/webform/table/ISDEV_REQUEST.entity';
import { IsDevFormRepository } from './is-dev.repositoty';
import { FormModule } from 'src/webform/form/form.module';
import { HandleFileFormModule } from 'src/webform/handle-file-form/handle-file-form.module';
import { FlowModule } from 'src/webform/flow/flow.module';
import { UsersModule } from 'src/amec/users/users.module';
import { ISDEV_STATUS } from 'src/common/Entities/webform/table/ISDEV_STATUS.entity';
import { ISDEV_TYPE } from 'src/common/Entities/webform/table/ISDEV_TYPE.entity';
import { ISDEV_CATEGORY } from 'src/common/Entities/webform/table/ISDEV_CATEGORY.entity';
import { ISDEV_BENEFIT } from 'src/common/Entities/webform/table/ISDEV_BENEFIT.entity';
import { ISDEV_MANHOURS } from 'src/common/Entities/webform/table/ISDEV_MANHOURS.entity';
import { ISDEV_INVESTMENT } from 'src/common/Entities/webform/table/ISDEV_INVESTMENT.entity';
import { ISFORM2_REQUEST } from 'src/common/Entities/webform/table/ISFORM2_REQUEST.entity';
import { ORGANIZATIONS } from 'src/common/Entities/webform/views/ORGANIZATIONS.entity';
import { ISSPEC_REQUEST } from 'src/common/Entities/webform/table/ISSPEC_REQUEST.entity';
import { ISUAT_REQUEST } from 'src/common/Entities/webform/table/ISUAT_REQUEST.entity';
import { ISUAT_TESTER } from 'src/common/Entities/webform/table/ISUAT_TESTER.entity';
import { ISUAT_CHECKSHEET } from 'src/common/Entities/webform/table/ISUAT_CHECKSHEET.entity';
import { ISUAT_CHECKSHEET_RESULT } from 'src/common/Entities/webform/table/ISUAT_CHECKSHEET_RESULT.entity';
import { ISRLS_REQUEST } from 'src/common/Entities/webform/table/ISRLS_REQUEST.entity';
import { IS_FILE } from 'src/common/Entities/webform/table/IS_FILE.entity';

@Module({
    imports: [
        TypeOrmModule.forFeature(
            [
                ISDEV_REQUEST,
                ISDEV_DEVELOPER,
                ISDEV_OBJECTIVE,
                ISDEV_CATEGORY,
                ISDEV_BENEFIT,
                ISDEV_INVESTMENT,
                ISDEV_MANHOURS,
                ISDEV_STATUS,
                ISDEV_TYPE,
                IS_DEVICEMST,
                LABORCOST,
                ISFORM2_REQUEST,
                ORGANIZATIONS,
                ISSPEC_REQUEST,
                ISUAT_REQUEST,
                ISUAT_TESTER,
                ISUAT_CHECKSHEET,
                ISUAT_CHECKSHEET_RESULT,
                ISRLS_REQUEST,
                IS_FILE,
            ],
            'mitsuConnection',
        ),
        FormModule,
        HandleFileFormModule,
        forwardRef(() => FlowModule),
        UsersModule,
    ],
    controllers: [IsDevController],
    providers: [IsDevService, IsDevReportService, IsDevGatesService, IsDevFormRepository],
    exports: [IsDevGatesService],
})
export class IsDevModule {}
