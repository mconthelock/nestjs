import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { VendorUserRequest } from 'src/common/Entities/pursys/table/VENDOR_USER_REQUESTS.entity';
import { FORMMST } from 'src/common/Entities/webform/table/FORMMST.entity';
import { FORM } from 'src/common/Entities/webform/table/FORM.entity';
import { FLOW } from 'src/common/Entities/webform/table/FLOW.entity';
import { ScmUsersClientService } from './scm-users-client.service';
import { VendorUsersRepository } from './vendor-users.repository';
import { PurVusrFlowHookService } from './pur-vusr-flow-hook.service';

@Module({
    imports: [
        TypeOrmModule.forFeature(
            [VendorUserRequest, FORMMST, FORM, FLOW],
            'mitsuConnection',
        ),
    ],
    providers: [
        VendorUsersRepository,
        ScmUsersClientService,
        PurVusrFlowHookService,
    ],
    exports: [
        PurVusrFlowHookService,
        VendorUsersRepository,
        ScmUsersClientService,
    ],
})
export class PurVusrFlowHookModule {}
