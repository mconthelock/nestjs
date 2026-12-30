import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PurchaseRequisition } from 'src/common/Entities/pursys/table/PURCHASE_REQUISITIONS.entity';
import { PurchaseRequisitionItem } from 'src/common/Entities/pursys/table/PURCHASE_REQUISITION_ITEMS.entity';
import { PurchaseRequisitionLog } from 'src/common/Entities/pursys/table/PURCHASE_REQUISITION_LOGS.entity';
import { Quotation } from 'src/common/Entities/pursys/table/QUOTATIONS.entity';
import { BudgetLine } from 'src/common/Entities/pursys/table/BUDGET_LINES.entity';
import { FORMMST } from 'src/common/Entities/webform/table/FORMMST.entity';
import { FORM } from 'src/common/Entities/webform/table/FORM.entity';
import { FLOW } from 'src/common/Entities/webform/table/FLOW.entity';
import { BudgetModule } from 'src/pursys/budget/budget.module';
import { OrdersModule } from 'src/pursys/orders/orders.module';
import { PurchaseRequisitionsRepository } from './purchase-requisitions.repository';
import { PurPrFlowHookService } from './pur-pr-flow-hook.service';

@Module({
    imports: [
        TypeOrmModule.forFeature(
            [
                PurchaseRequisition,
                PurchaseRequisitionItem,
                PurchaseRequisitionLog,
                Quotation,
                BudgetLine,
                FORMMST,
                FORM,
                FLOW,
            ],
            'mitsuConnection',
        ),
        BudgetModule,
        OrdersModule,
    ],
    providers: [PurchaseRequisitionsRepository, PurPrFlowHookService],
    exports: [PurPrFlowHookService],
})
export class PurPrFlowHookModule {}
