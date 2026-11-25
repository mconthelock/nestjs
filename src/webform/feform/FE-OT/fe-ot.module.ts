import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FEOT_DETAILS } from 'src/common/Entities/webform/table/FEOT_DETAILS.entity';
import { FEOTController } from './fe-ot.controller';
import { FEOTService } from './fe-ot.service';
import { FEOTRepository } from './fe-ot.repository';
import { FEOT_REQUESTS } from 'src/common/Entities/webform/table/FEOT_REQUESTS.entity';
import { FormmstModule } from 'src/webform/formmst/formmst.module';
import { FormModule } from 'src/webform/form/form.module';
import { FlowModule } from 'src/webform/flow/flow.module';
import { HandleFileFormModule } from 'src/webform/handle-file-form/handle-file-form.module';
import { AmeccalendarModule } from 'src/amecmfg/ameccalendar/ameccalendar.module';
import { FeFileModule } from '../fe-file/fe-file.module';

@Module({
    imports: [
        TypeOrmModule.forFeature([FEOT_DETAILS, FEOT_REQUESTS], 'webformConnection'),
        FormmstModule,
        FormModule,
        FlowModule,
        HandleFileFormModule,
        AmeccalendarModule,
        FeFileModule,
    ],
    controllers: [FEOTController],
    providers: [FEOTService, FEOTRepository],
    exports: [FEOTService],
})
export class FEOTModule {}
