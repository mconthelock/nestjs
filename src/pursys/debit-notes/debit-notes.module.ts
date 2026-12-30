import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BudgetTransaction } from 'src/common/Entities/pursys/table/BUDGET_TRANSACTIONS.entity';
import { PurDebitNote } from 'src/common/Entities/pursys/table/PUR_DEBIT_NOTES.entity';
import { PurDebitNoteItem } from 'src/common/Entities/pursys/table/PUR_DEBIT_NOTE_ITEMS.entity';
import { QcClaimSlip } from 'src/common/Entities/pursys/table/QC_CLAIM_SLIPS.entity';
import { QcClaimSlipItem } from 'src/common/Entities/pursys/table/QC_CLAIM_SLIP_ITEMS.entity';
import { MailModule } from 'src/common/services/mail/mail.module';
import { ClaimsModule } from '../claims/claims.module';
import { OrdersModule } from '../orders/orders.module';
import { ReceivingModule } from '../receiving/receiving.module';
import { DebitNotesController } from './debit-notes.controller';
import { DebitNotesRepository } from './debit-notes.repository';
import { DebitNotesService } from './debit-notes.service';
import { PurDbnFlowHookService } from './pur-dbn-flow-hook.service';

@Module({
    imports: [
        TypeOrmModule.forFeature(
            [
                PurDebitNote,
                PurDebitNoteItem,
                QcClaimSlip,
                QcClaimSlipItem,
                BudgetTransaction,
            ],
            'mitsuConnection',
        ),
        OrdersModule,
        ClaimsModule,
        ReceivingModule,
        MailModule,
    ],
    controllers: [DebitNotesController],
    providers: [
        DebitNotesRepository,
        DebitNotesService,
        PurDbnFlowHookService,
    ],
    exports: [DebitNotesRepository, DebitNotesService, PurDbnFlowHookService],
})
export class DebitNotesModule {}
