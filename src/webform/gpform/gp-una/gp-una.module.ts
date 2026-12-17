import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FormmstModule } from 'src/webform/formmst/formmst.module';
import { FormModule } from 'src/webform/form/form.module';
import { FlowModule } from 'src/webform/flow/flow.module';
import { GpFileModule } from 'src/webform/gpform/gp-file/gp-file.module';
import { GPUNA_FORM } from 'src/common/Entities/webform/table/GPUNA_FORM.entity';
import { UNIFORM } from 'src/common/Entities/gpreport/table/UNIFORM.entity';
import { UNIFORM_CATEGORY } from 'src/common/Entities/gpreport/table/UNIFORM_CATEGORY.entity';
import { UNIFORM_GROUP } from 'src/common/Entities/gpreport/table/UNIFORM_GROUP.entity';
import { UNIFORM_TRANSACTION } from 'src/common/Entities/gpreport/table/UNIFORM_TRANSACTION.entity';
import { GPUNF_FORM } from 'src/common/Entities/webform/table/GPUNF_FORM.entity';
import { GPUNF_TYPE } from 'src/common/Entities/webform/table/GPUNF_TYPE.entity';
import { FORM } from 'src/common/Entities/webform/table/FORM.entity';
import { GpUnaRepository } from './gp-una.repository';
import { GpUnaService } from './gp-una.service';
import { GpUnaController } from './gp-una.controller';

@Module({
    imports: [
        TypeOrmModule.forFeature(
            [
                GPUNA_FORM,
                UNIFORM,
                UNIFORM_CATEGORY,
                UNIFORM_GROUP,
                UNIFORM_TRANSACTION,
                GPUNF_FORM,
                GPUNF_TYPE,
                FORM,
            ],
            'mitsuConnection',
        ),
        FormmstModule,
        FormModule,
        FlowModule,
        GpFileModule,
    ],
    controllers: [GpUnaController],
    providers: [GpUnaService, GpUnaRepository],
    exports: [GpUnaService],
})
export class GpUnaModule {}
