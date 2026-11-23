import { Module } from '@nestjs/common';
import { IeMdwService } from './ie-mdw.service';
import { IeMdwController } from './ie-mdw.controller';
import { IemdwFormModule } from './iemdw_form/iemdw_form.module';

@Module({
  controllers: [IeMdwController],
  providers: [IeMdwService],
  imports: [IemdwFormModule],
})
export class IeMdwModule {}
