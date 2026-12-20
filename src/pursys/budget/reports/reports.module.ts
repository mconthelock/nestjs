import { DynamicModule, Module, Type } from '@nestjs/common';
import { BudgetRolesGuard } from '../common/budget-rbac';
import { BudgetReportsExcelService } from './budget-reports-excel.service';
import { BudgetReportsController } from './budget-reports.controller';
import { BudgetReportsRepository } from './budget-reports.repository';
import { BudgetReportsService } from './budget-reports.service';
import {
    DefaultInReviewBudgetProvider,
    IN_REVIEW_BUDGET_PROVIDER,
    InReviewBudgetProvider,
} from './in-review-budget.provider';

@Module({
    controllers: [BudgetReportsController],
    providers: [
        BudgetRolesGuard,
        BudgetReportsRepository,
        {
            provide: IN_REVIEW_BUDGET_PROVIDER,
            useClass: DefaultInReviewBudgetProvider,
        },
        BudgetReportsService,
        BudgetReportsExcelService,
    ],
    exports: [
        BudgetReportsRepository,
        IN_REVIEW_BUDGET_PROVIDER,
        BudgetReportsService,
        BudgetReportsExcelService,
    ],
})
export class ReportsModule {
    static withInReviewProvider(
        providerClass: Type<InReviewBudgetProvider>,
    ): DynamicModule {
        return {
            module: ReportsModule,
            providers: [
                providerClass,
                {
                    provide: IN_REVIEW_BUDGET_PROVIDER,
                    useExisting: providerClass,
                },
            ],
            exports: [providerClass, IN_REVIEW_BUDGET_PROVIDER],
        };
    }
}
