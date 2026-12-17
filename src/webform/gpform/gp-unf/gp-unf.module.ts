import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FormModule } from 'src/webform/form/form.module';
import { FlowModule } from 'src/webform/flow/flow.module';
import { FormmstModule } from 'src/webform/formmst/formmst.module';
import { UsersModule } from 'src/amec/users/users.module';
import { UniformModule } from 'src/gpreport/uniform/uniform.module';
import { GPUNF_FORM } from 'src/common/Entities/webform/table/GPUNF_FORM.entity';
import { GPUNF_DETAIL } from 'src/common/Entities/webform/table/GPUNF_DETAIL.entity';
import { GPUNF_TYPE } from 'src/common/Entities/webform/table/GPUNF_TYPE.entity';
import { GpUnfRepository } from './gp-unf.repository';
import { GpUnfService } from './gp-unf.service';
import { GpUnfController } from './gp-unf.controller';

@Module({
    imports: [
        TypeOrmModule.forFeature([GPUNF_FORM, GPUNF_DETAIL, GPUNF_TYPE], 'mitsuConnection'),
        FormmstModule,
        FormModule,
        FlowModule,
        UsersModule,
        UniformModule,
    ],
    controllers: [GpUnfController],
    providers: [GpUnfService, GpUnfRepository],
    exports: [GpUnfService],
})
export class GpUnfModule {}
