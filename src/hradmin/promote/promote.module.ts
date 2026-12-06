import { Module } from '@nestjs/common';
import { PromoteService } from './promote.service';
import { PromoteController } from './promote.controller';
import { MasterkeyModule } from '../masterkey/masterkey.module';
import { HrAdminSharedModule } from '../shared/hradmin-shared.module';
import { JobpromoteController } from './jobpromote.controller';
import { MailModule } from 'src/common/services/mail/mail.module';

@Module({
    imports: [HrAdminSharedModule, MasterkeyModule, MailModule],
    controllers: [PromoteController, JobpromoteController],
    providers: [PromoteService],
})
export class PromoteModule {}
