import { Module } from '@nestjs/common';
import { TwidocService } from './twidoc.service';
import { TwidocController } from './twidoc.controller';
import { JobTwiController } from './jobtwi.controller';
import { MasterkeyModule } from '../masterkey/masterkey.module';
import { HrAdminSharedModule } from '../shared/hradmin-shared.module';
import { MailModule } from 'src/common/services/mail/mail.module';

@Module({
    imports: [HrAdminSharedModule, MasterkeyModule, MailModule],
    controllers: [TwidocController, JobTwiController],
    providers: [TwidocService],
})
export class TwidocModule {}
