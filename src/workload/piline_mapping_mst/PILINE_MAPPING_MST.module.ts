import { PilineMasterManagementController } from './PILINE_MASTER_MANAGEMENT.controller';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PILINE_MAPPING_MST } from 'src/common/Entities/workload/table/PILINE_MAPPING_MST.entity';
import { PILINE_MATERIAL_MST } from 'src/common/Entities/workload/table/PILINE_MATERIAL_MST.entity';
import { PilineMaterialMstController } from '../piline_material_mst/PILINE_MATERIAL_MST.controller';
import { PilineMaterialMstService } from '../piline_material_mst/PILINE_MATERIAL_MST.service';
import { PilineMaterialMstRepository } from '../piline_material_mst/PILINE_MATERIAL_MST.repository';
import { PilineMappingMstController } from './PILINE_MAPPING_MST.controller';
import { PilineMappingMstService } from './PILINE_MAPPING_MST.service';
import { PilineMappingMstRepository } from './PILINE_MAPPING_MST.repository';

@Module({
    imports: [
        TypeOrmModule.forFeature([PILINE_MAPPING_MST, PILINE_MATERIAL_MST], 'workloadConnection'),
    ],
    controllers: [PilineMappingMstController, PilineMasterManagementController, PilineMaterialMstController],
    providers: [
        PilineMappingMstService,
        PilineMappingMstRepository,
        PilineMaterialMstService,
        PilineMaterialMstRepository,
    ],
    exports: [PilineMappingMstService],
})
export class PilineMappingMstModule {}
