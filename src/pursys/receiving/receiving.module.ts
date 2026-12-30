import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BudgetTransaction } from 'src/common/Entities/pursys/table/BUDGET_TRANSACTIONS.entity';
import { PoReceivingTransaction } from 'src/common/Entities/pursys/table/PO_RECEIVING_TRANSACTIONS.entity';
import { PoReceivingSyncWatermark } from 'src/common/Entities/pursys/table/PO_RECEIVING_SYNC_WATERMARKS.entity';
import { PurchaseRequisition } from 'src/common/Entities/pursys/table/PURCHASE_REQUISITIONS.entity';
import { QcClaimSlip } from 'src/common/Entities/pursys/table/QC_CLAIM_SLIPS.entity';
import { QcClaimSlipItem } from 'src/common/Entities/pursys/table/QC_CLAIM_SLIP_ITEMS.entity';
import { MailModule } from 'src/common/services/mail/mail.module';
import { IthModule } from 'src/datacenter/ith/ith.module';
import { OrdersModule } from '../orders/orders.module';
import { As400IthAdapter } from './adapters/as400-ith.adapter';
import { WhSystemAdapter } from './adapters/wh-system.adapter';
import { As400SyncScheduler } from './as400-sync.scheduler';
import { OrdersReceivingController } from './orders-receiving.controller';
import { PoFulfillmentService } from './po-fulfillment.service';
import { ReceivingController } from './receiving.controller';
import { ReceivingIngestionService } from './receiving-ingestion.service';
import { ReceivingRepository } from './receiving.repository';

@Module({
    imports: [
        TypeOrmModule.forFeature(
            [
                PoReceivingTransaction,
                PoReceivingSyncWatermark,
                PurchaseRequisition,
                QcClaimSlip,
                QcClaimSlipItem,
                BudgetTransaction,
            ],
            'mitsuConnection',
        ),
        IthModule,
        OrdersModule,
        MailModule,
    ],
    controllers: [ReceivingController, OrdersReceivingController],
    providers: [
        ReceivingRepository,
        As400IthAdapter,
        WhSystemAdapter,
        PoFulfillmentService,
        ReceivingIngestionService,
        As400SyncScheduler,
    ],
    exports: [
        ReceivingRepository,
        WhSystemAdapter,
        PoFulfillmentService,
        ReceivingIngestionService,
    ],
})
export class ReceivingModule {}
