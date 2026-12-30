import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PurchaseRequisition } from 'src/common/Entities/pursys/table/PURCHASE_REQUISITIONS.entity';
import { PurchaseRequisitionItem } from 'src/common/Entities/pursys/table/PURCHASE_REQUISITION_ITEMS.entity';
import { PurchaseRequisitionLog } from 'src/common/Entities/pursys/table/PURCHASE_REQUISITION_LOGS.entity';
import { PurchaserCostCenterMap } from 'src/common/Entities/pursys/table/PURCHASER_COST_CENTER_MAP.entity';
import { Quotation } from 'src/common/Entities/pursys/table/QUOTATIONS.entity';
import { BudgetLine } from 'src/common/Entities/pursys/table/BUDGET_LINES.entity';
import { FORMMST } from 'src/common/Entities/webform/table/FORMMST.entity';
import { FORM } from 'src/common/Entities/webform/table/FORM.entity';
import { FLOW } from 'src/common/Entities/webform/table/FLOW.entity';
import { BudgetModule } from 'src/pursys/budget/budget.module';
import { FormModule } from 'src/webform/form/form.module';
import { FormLinkModule } from 'src/webform/form-link/form-link.module';
import { FlowModule } from 'src/webform/flow/flow.module';
import { OrgposModule } from 'src/webform/orgpos/orgpos.module';
import { OrgTreeModule } from 'src/webform/org-tree/org-tree.module';
import { UsersModule } from 'src/amec/users/users.module';
import { RepModule } from 'src/webform/rep/rep.module';
import { PurchaserMapRepository } from './purchaser-map/purchaser-map.repository';
import { PurchaserMapService } from './purchaser-map/purchaser-map.service';
import { PurchaserMapController } from './purchaser-map/purchaser-map.controller';
import { PurchaseRequisitionsRepository } from './purchase-requisitions.repository';
import { PrApprovalResolverService } from './pr-approval-resolver.service';
import { PurchaseRequisitionsService } from './purchase-requisitions.service';
import { PurchaseRequisitionsController } from './purchase-requisitions.controller';

export const PURCHASE_REQUISITION_ENTITIES = [
    PurchaseRequisition,
    PurchaseRequisitionItem,
    PurchaseRequisitionLog,
    PurchaserCostCenterMap,
    Quotation,
    BudgetLine,
    FORMMST,
    FORM,
    FLOW,
];

@Module({
    imports: [
        TypeOrmModule.forFeature(
            PURCHASE_REQUISITION_ENTITIES,
            'mitsuConnection',
        ),
        BudgetModule,
        FormModule,
        FormLinkModule,
        FlowModule,
        OrgposModule,
        OrgTreeModule,
        UsersModule,
        RepModule,
    ],
    // Register PurchaserMapController BEFORE PurchaseRequisitionsController so
    // /purchase-requisitions/purchaser-map is matched before /purchase-requisitions/:id
    controllers: [PurchaserMapController, PurchaseRequisitionsController],
    providers: [
        PurchaserMapRepository,
        PurchaserMapService,
        PurchaseRequisitionsRepository,
        PrApprovalResolverService,
        PurchaseRequisitionsService,
    ],
    exports: [
        TypeOrmModule,
        PurchaserMapRepository,
        PurchaserMapService,
        PurchaseRequisitionsRepository,
        PrApprovalResolverService,
        PurchaseRequisitionsService,
    ],
})
export class PurchaseRequisitionsModule {}
