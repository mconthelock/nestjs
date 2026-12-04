import { User } from 'src/common/Entities/webform/views/AMECUSERALL.entity';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FireFceFormHead } from 'src/common/Entities/gpreport/table/FIRE_FCE_FORM_HEAD.entity';
import { FireFceFormHeadController } from './fire-fce-form-head.controller';
import { FireFceFormHeadRepository } from './fire-fce-form-head.repository';
import { FireFceFormHeadService } from './fire-fce-form-head.service';
import { FireFceFdcDetail } from 'src/common/Entities/gpreport/table/FIRE_FCE_FDC_DETAIL.entity';
import { FireFceFdcDetailController } from './fire-fce-fdc-detail.controller';
import { FireFceFdcDetailRepository } from './fire-fce-fdc-detail.repository';
import { FireFceFdcDetailService } from './fire-fce-fdc-detail.service';
import { FireFceCabinetDetail } from 'src/common/Entities/gpreport/table/FIRE_FCE_CABINET_DETAIL.entity';
import { FireFceCabinetDetailController } from './fire-fce-cabinet-detail.controller';
import { FireFceCabinetDetailRepository } from './fire-fce-cabinet-detail.repository';
import { FireFceCabinetDetailService } from './fire-fce-cabinet-detail.service';

@Module({
    imports: [TypeOrmModule.forFeature([FireFceFormHead, FireFceFdcDetail, FireFceCabinetDetail, User], 'mitsuConnection')],
    controllers: [FireFceFormHeadController, FireFceFdcDetailController, FireFceCabinetDetailController],
    providers: [FireFceFormHeadService, FireFceFormHeadRepository, FireFceFdcDetailService, FireFceFdcDetailRepository, FireFceCabinetDetailService, FireFceCabinetDetailRepository],
    exports: [FireFceFormHeadService, FireFceFdcDetailService, FireFceCabinetDetailService],
})
export class FireCheckEquipmentModule {}
