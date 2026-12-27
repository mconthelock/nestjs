import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { IsForm4Service } from './is-form4.service';
import { IsForm4Controller } from './is-form4.controller';
import { IsForm4Repository } from './is-form4.repository';

import { ISFORM4_REQUEST } from 'src/common/Entities/webform/table/ISFORM4_REQUEST.entity';
import { ISFORM4_ACTUAL_BENEFIT } from 'src/common/Entities/webform/table/ISFORM4_ACTUAL_BENEFIT.entity';
import { ISDEV_REQUEST } from 'src/common/Entities/webform/table/ISDEV_REQUEST.entity';
import { FORMMST } from 'src/common/Entities/webform/table/FORMMST.entity';

import { FormModule } from 'src/webform/form/form.module';
import { FlowModule } from 'src/webform/flow/flow.module';
import { FormLinkModule } from 'src/webform/form-link/form-link.module';

@Module({
    imports: [
        TypeOrmModule.forFeature(
            [ISFORM4_REQUEST, ISFORM4_ACTUAL_BENEFIT, ISDEV_REQUEST, FORMMST],
            'mitsuConnection',
        ),
        FormModule,
        FlowModule,
        FormLinkModule,
    ],
    controllers: [IsForm4Controller],
    providers: [IsForm4Service, IsForm4Repository],
    exports: [IsForm4Service],
})
export class IsForm4Module {}
