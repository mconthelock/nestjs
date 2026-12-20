import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { IEBGP_FORM } from 'src/common/Entities/webform/table/IEBGP_FORM.entity';
import { IEBGP_FORM_DETAIL } from 'src/common/Entities/webform/table/IEBGP_FORM_DETAIL.entity';
import { IEBGP_PAYMENT_PLAN } from 'src/common/Entities/webform/table/IEBGP_PAYMENT_PLAN.entity';
import { BudgetModule } from 'src/pursys/budget/budget.module';
import { IN_REVIEW_BUDGET_PROVIDER } from 'src/pursys/budget/reports/in-review-budget.provider';
import { FlowModule } from 'src/webform/flow/flow.module';
import { FormModule } from 'src/webform/form/form.module';
import { FormmstModule } from 'src/webform/formmst/formmst.module';
import { IeBgpInReviewBudgetProvider } from './ie-bgp-in-review.provider';
import { IeBgpController } from './ie-bgp.controller';
import { IeBgpRepository } from './ie-bgp.repository';
import { IeBgpService } from './ie-bgp.service';

export const IEBGP_ENTITIES = [
    IEBGP_FORM,
    IEBGP_FORM_DETAIL,
    IEBGP_PAYMENT_PLAN,
];

@Module({
    imports: [
        TypeOrmModule.forFeature(IEBGP_ENTITIES, 'mitsuConnection'),
        BudgetModule,
        FormModule,
        FormmstModule,
        FlowModule,
    ],
    controllers: [IeBgpController],
    providers: [
        IeBgpRepository,
        IeBgpService,
        IeBgpInReviewBudgetProvider,
        {
            provide: IN_REVIEW_BUDGET_PROVIDER,
            useExisting: IeBgpInReviewBudgetProvider,
        },
    ],
    exports: [
        TypeOrmModule,
        IeBgpRepository,
        IeBgpService,
        IeBgpInReviewBudgetProvider,
        IN_REVIEW_BUDGET_PROVIDER,
    ],
})
export class IeBgpModule {}
