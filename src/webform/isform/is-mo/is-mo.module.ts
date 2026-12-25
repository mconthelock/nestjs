import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ISMO_REQUEST } from 'src/common/Entities/webform/table/ISMO_REQUEST.entity';
import { IS_FILE } from 'src/common/Entities/webform/table/IS_FILE.entity';
import { FLOW } from 'src/common/Entities/webform/table/FLOW.entity';
import { User } from 'src/common/Entities/amec/views/user.entity';
import { FormModule } from 'src/webform/form/form.module';
import { FlowModule } from 'src/webform/flow/flow.module';
import { HandleFileFormModule } from 'src/webform/handle-file-form/handle-file-form.module';
import { IsMoController } from './is-mo.controller';
import { IsMoService } from './is-mo.service';
import { IsMoRepository } from './is-mo.repository';

@Module({
    imports: [
        TypeOrmModule.forFeature([ISMO_REQUEST, IS_FILE, FLOW, User], 'mitsuConnection'),
        FormModule,
        FlowModule,
        HandleFileFormModule,
    ],
    controllers: [IsMoController],
    providers: [IsMoService, IsMoRepository],
    exports: [IsMoService],
})
export class IsMoModule {}
