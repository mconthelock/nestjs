import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FireCsTypeMst } from 'src/common/Entities/gpreport/table/FIRE_CS_TYPE_MST.entity';
import { FireCsTypeMstController } from './fire-cs-type-mst.controller';
import { FireCsTypeMstService } from './fire-cs-type-mst.service';
import { FireCsTypeMstRepository } from './fire-cs-type-mst.repository';
import { FireCsItemMst } from 'src/common/Entities/gpreport/table/FIRE_CS_ITEM_MST.entity';
import { FireCsItemMstController } from './fire-cs-item-mst.controller';
import { FireCsItemMstService } from './fire-cs-item-mst.service';
import { FireCsItemMstRepository } from './fire-cs-item-mst.repository';
import { FireCsColumnMapMst } from 'src/common/Entities/gpreport/table/FIRE_CS_COLUMN_MAP_MST.entity';
import { FireCsColumnMapMstController } from './fire-cs-column-map-mst.controller';
import { FireCsColumnMapMstService } from './fire-cs-column-map-mst.service';
import { FireCsColumnMapMstRepository } from './fire-cs-column-map-mst.repository';
import { FireCsFormHead } from 'src/common/Entities/gpreport/table/FIRE_CS_FORM_HEAD.entity';
import { FireCsFormHeadController } from './fire-cs-form-head.controller';
import { FireCsFormHeadService } from './fire-cs-form-head.service';
import { FireCsFormHeadRepository } from './fire-cs-form-head.repository';
import { FireCsFormDetail } from 'src/common/Entities/gpreport/table/FIRE_CS_FORM_DETAIL.entity';
import { FireCsFormDetailController } from './fire-cs-form-detail.controller';
import { FireCsFormDetailService } from './fire-cs-form-detail.service';
import { FireCsFormDetailRepository } from './fire-cs-form-detail.repository';
import { FireCsFormItem } from 'src/common/Entities/gpreport/table/FIRE_CS_FORM_ITEM.entity';
import { FireCsFormItemController } from './fire-cs-form-item.controller';
import { FireCsFormItemService } from './fire-cs-form-item.service';
import { FireCsFormItemRepository } from './fire-cs-form-item.repository';
import { FireCsFormResult } from 'src/common/Entities/gpreport/table/FIRE_CS_FORM_RESULT.entity';
import { FireCsFormResultController } from './fire-cs-form-result.controller';
import { FireCsFormResultService } from './fire-cs-form-result.service';
import { FireCsFormResultRepository } from './fire-cs-form-result.repository';

@Module({
    imports: [TypeOrmModule.forFeature([
        FireCsTypeMst,
        FireCsItemMst,
        FireCsColumnMapMst,
        FireCsFormHead,
        FireCsFormDetail,
        FireCsFormItem,
        FireCsFormResult,
    ], 'mitsuConnection')],
    controllers: [
        FireCsTypeMstController,
        FireCsItemMstController,
        FireCsColumnMapMstController,
        FireCsFormHeadController,
        FireCsFormDetailController,
        FireCsFormItemController,
        FireCsFormResultController,
    ],
    providers: [
        FireCsTypeMstService, FireCsTypeMstRepository,
        FireCsItemMstService, FireCsItemMstRepository,
        FireCsColumnMapMstService, FireCsColumnMapMstRepository,
        FireCsFormHeadService, FireCsFormHeadRepository,
        FireCsFormDetailService, FireCsFormDetailRepository,
        FireCsFormItemService, FireCsFormItemRepository,
        FireCsFormResultService, FireCsFormResultRepository,
    ],
    exports: [
        FireCsTypeMstService,
        FireCsItemMstService,
        FireCsColumnMapMstService,
        FireCsFormHeadService,
        FireCsFormDetailService,
        FireCsFormItemService,
        FireCsFormResultService,
    ],
})
export class FireChecksheetModule {}
