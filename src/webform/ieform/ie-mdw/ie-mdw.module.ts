import { Module } from '@nestjs/common';
import { IeMdwService } from './ie-mdw.service';
import { IeMdwController } from './ie-mdw.controller';
import { IemdwFormModule } from './iemdw_form/iemdw_form.module';
import { FlowModule } from 'src/webform/flow/flow.module';

@Module({
    controllers: [IeMdwController],
    providers: [IeMdwService],
    imports: [FlowModule, IemdwFormModule],
})
export class IeMdwModule {}
