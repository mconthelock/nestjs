import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ISPUR_REQUEST } from 'src/common/Entities/webform/table/ISPUR_REQUEST.entity';
import { ISPUR_PERMISSION } from 'src/common/Entities/webform/table/ISPUR_PERMISSION.entity';
import { FLOW } from 'src/common/Entities/webform/table/FLOW.entity';
import { User } from 'src/common/Entities/amec/views/user.entity';
import { Appsuser } from 'src/common/Entities/docinv/table/appsuser.entity';
import { Appsgroup } from 'src/common/Entities/docinv/table/appsgroup.entity';
import { APP_PERMISSIONS } from 'src/common/Entities/docinv/table/APP_PERMISSIONS.entity';
import { APP_PERMISSIONS_GROUP } from 'src/common/Entities/docinv/table/APP_PERMISSIONS_GROUP.entity';
import { APP_PERMISSIONS_USER } from 'src/common/Entities/docinv/table/APP_PERMISSIONS_USER.entity';
import { FormModule } from 'src/webform/form/form.module';
import { FlowModule } from 'src/webform/flow/flow.module';
import { MailModule } from 'src/common/services/mail/mail.module';
import { IsPurController } from './is-pur.controller';
import { IsPurService } from './is-pur.service';
import { IsPurRepository } from './is-pur.repository';

@Module({
    imports: [
        TypeOrmModule.forFeature(
            [
                ISPUR_REQUEST,
                ISPUR_PERMISSION,
                FLOW,
                User,
                Appsuser,
                Appsgroup,
                APP_PERMISSIONS,
                APP_PERMISSIONS_GROUP,
                APP_PERMISSIONS_USER,
            ],
            'mitsuConnection',
        ),
        FormModule,
        FlowModule,
        MailModule,
    ],
    controllers: [IsPurController],
    providers: [IsPurService, IsPurRepository],
    exports: [IsPurService],
})
export class IsPurModule {}
