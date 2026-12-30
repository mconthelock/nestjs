import { Module } from '@nestjs/common';
import { ReceivingModule } from '../receiving/receiving.module';
import { ClaimsController } from './claims.controller';
import { QaSclFlowHookService } from './qa-scl-flow-hook.service';
import { ScmClaimsClientService } from './scm-claims-client.service';

@Module({
    imports: [ReceivingModule],
    controllers: [ClaimsController],
    providers: [ScmClaimsClientService, QaSclFlowHookService],
    exports: [ScmClaimsClientService, QaSclFlowHookService],
})
export class ClaimsModule {}
