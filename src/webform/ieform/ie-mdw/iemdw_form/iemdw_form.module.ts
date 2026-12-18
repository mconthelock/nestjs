import { Module } from '@nestjs/common';
import { IemdwFormService } from './iemdw_form.service';
import { IemdwFormController } from './iemdw_form.controller';
import { IEMDW_FORM } from 'src/common/Entities/webform/table/IEMDW_FORM.entity';
import { TypeOrmModule } from '@nestjs/typeorm';
import { IEMDWFormRepository } from './iemdw_form.repository';

@Module({
    imports: [TypeOrmModule.forFeature([IEMDW_FORM], 'mitsuConnection')],
    controllers: [IemdwFormController],
    providers: [IemdwFormService, IEMDWFormRepository],
    exports: [IEMDWFormRepository],
})
export class IemdwFormModule {}
