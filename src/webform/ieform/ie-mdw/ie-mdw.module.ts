import { Module } from '@nestjs/common';
import { IeMdwService } from './ie-mdw.service';
import { IeMdwController } from './ie-mdw.controller';
import { IemdwFormModule } from './iemdw_form/iemdw_form.module';
import { IetsFormModule } from '../ie-ts/iets_form/iets_form.module';
import { FlowModule } from 'src/webform/flow/flow.module';
import { FormModule } from 'src/webform/form/form.module';
import { MailModule } from 'src/common/services/mail/mail.module';

@Module({
    controllers: [IeMdwController],
    providers: [IeMdwService],
    imports: [FlowModule, IemdwFormModule, FormModule, MailModule, IetsFormModule],
})
export class IeMdwModule {}
