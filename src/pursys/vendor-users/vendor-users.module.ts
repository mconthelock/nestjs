import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { VendorUserRequest } from 'src/common/Entities/pursys/table/VENDOR_USER_REQUESTS.entity';
import { FORMMST } from 'src/common/Entities/webform/table/FORMMST.entity';
import { FORM } from 'src/common/Entities/webform/table/FORM.entity';
import { FLOW } from 'src/common/Entities/webform/table/FLOW.entity';
import { FormModule } from 'src/webform/form/form.module';
import { PurVusrFlowHookModule } from './pur-vusr-flow-hook.module';
import { VendorUsersController } from './vendor-users.controller';
import { VendorUsersService } from './vendor-users.service';

@Module({
    imports: [
        TypeOrmModule.forFeature(
            [VendorUserRequest, FORMMST, FORM, FLOW],
            'mitsuConnection',
        ),
        FormModule,
        PurVusrFlowHookModule,
    ],
    controllers: [VendorUsersController],
    providers: [VendorUsersService],
    exports: [VendorUsersService],
})
export class VendorUsersModule {}
