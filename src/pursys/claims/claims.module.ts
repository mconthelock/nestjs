import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { QcClaimSlip } from 'src/common/Entities/pursys/table/QC_CLAIM_SLIPS.entity';
import { QcClaimSlipItem } from 'src/common/Entities/pursys/table/QC_CLAIM_SLIP_ITEMS.entity';
import { ReceivingModule } from '../receiving/receiving.module';
import { ClaimsController } from './claims.controller';
import { ClaimsRepository } from './claims.repository';
import { QcSclFlowHookService } from './qc-scl-flow-hook.service';
import { ScmClaimsClientService } from './scm-claims-client.service';

@Module({
    imports: [
        TypeOrmModule.forFeature(
            [QcClaimSlip, QcClaimSlipItem],
            'mitsuConnection',
        ),
        ReceivingModule,
    ],
    controllers: [ClaimsController],
    providers: [
        ClaimsRepository,
        ScmClaimsClientService,
        QcSclFlowHookService,
    ],
    exports: [ClaimsRepository, ScmClaimsClientService, QcSclFlowHookService],
})
export class ClaimsModule {}
