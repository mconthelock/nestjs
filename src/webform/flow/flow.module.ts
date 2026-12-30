import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FlowService } from './flow.service';
import { FlowController } from './flow.controller';
import { RepModule } from '../rep/rep.module';
import { FormModule } from '../form/form.module';
import { UsersModule } from 'src/amec/users/users.module';
import { FormmstModule } from '../formmst/formmst.module';
import { MailModule } from 'src/common/services/mail/mail.module';
import { FlowRepository } from './flow.repository';
import { ShowFlowService } from './show-flow.service';
import { DoactionFlowService } from './doaction.service';
import { DeleteFlowStepService } from './delete-flow-step.service';
import { FLOW } from 'src/common/Entities/webform/table/FLOW.entity';
import { FORM } from 'src/common/Entities/webform/table/FORM.entity';
import { STEPMST } from 'src/common/Entities/webform/table/STEPMST.entity';
import { EMAILACK } from 'src/common/Entities/webform/table/EMAILACK.entity';
import { AEmployee } from 'src/common/Entities/amec/table/AEMPLOYEE.entity';
import { PPOSITION } from 'src/common/Entities/amec/table/PPOSITION.entity';
import { AMECUSERALL } from 'src/common/Entities/amec/views/AMECUSERALL.entity';
import { InsertFlowStepService } from './insert-flow-step.service';
import { OrgposModule } from '../orgpos/orgpos.module';
import { OrgTreeModule } from '../org-tree/org-tree.module';
import { FlowmstModule } from '../flowmst/flowmst.module';
import { PerformanceLoggerProvider } from 'src/common/logger/performance-logger.provider';
import { IsDevGatesModule } from '../isform/is-dev/is-dev-gates.module';
import { PurPrFlowHookModule } from 'src/pursys/purchase-requisitions/pur-pr-flow-hook.module';
import { PurVusrFlowHookModule } from 'src/pursys/vendor-users/pur-vusr-flow-hook.module';

@Module({
    imports: [
        TypeOrmModule.forFeature(
            [FLOW, FORM, STEPMST, EMAILACK, AEmployee, PPOSITION, AMECUSERALL],
            'mitsuConnection',
        ),
        RepModule,
        MailModule,
        forwardRef(() => FormModule),
        FormmstModule,
        FlowmstModule,
        UsersModule,
        OrgposModule,
        OrgTreeModule,
        IsDevGatesModule,
        PurPrFlowHookModule,
        PurVusrFlowHookModule,
    ],
    controllers: [FlowController],
    providers: [
        FlowService,
        FlowRepository,
        ShowFlowService,
        DoactionFlowService,
        DeleteFlowStepService,
        InsertFlowStepService,
        PerformanceLoggerProvider,
    ],
    exports: [
        FlowService,
        FlowRepository,
        ShowFlowService,
        DoactionFlowService,
        DeleteFlowStepService,
        InsertFlowStepService,
    ],
})
export class FlowModule {}
