import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BudgetCycle } from 'src/common/Entities/pursys/table/BUDGET_CYCLES.entity';
import { BudgetMainType } from 'src/common/Entities/pursys/table/BUDGET_MAIN_TYPES.entity';
import { BudgetCategory } from 'src/common/Entities/pursys/table/BUDGET_CATEGORIES.entity';
import { BudgetPlan } from 'src/common/Entities/pursys/table/BUDGET_PLANS.entity';
import { BudgetLine } from 'src/common/Entities/pursys/table/BUDGET_LINES.entity';
import { BudgetPaymentPlan } from 'src/common/Entities/pursys/table/BUDGET_PAYMENT_PLANS.entity';
import { BudgetTransaction } from 'src/common/Entities/pursys/table/BUDGET_TRANSACTIONS.entity';
import { BudgetApprovalRule } from 'src/common/Entities/pursys/table/BUDGET_APPROVAL_RULES.entity';
import { BudgetApprovalRulesRepository } from './approval-rules/budget-approval-rules.repository';
import { BudgetApprovalRulesService } from './approval-rules/budget-approval-rules.service';
import { BudgetApprovalRulesController } from './approval-rules/budget-approval-rules.controller';
import { BudgetRolesGuard } from './common/budget-rbac';
import { BudgetCategoryRepository } from './categories/budget-category.repository';
import { BudgetCategoriesService } from './categories/budget-categories.service';
import { BudgetCategoriesController } from './categories/budget-categories.controller';
import { BudgetGlMappingService } from './gl-mapping/budget-gl-mapping.service';
import { BudgetGlMappingController } from './gl-mapping/budget-gl-mapping.controller';
import { BudgetCycleRepository } from './cycles/budget-cycle.repository';
import { BudgetCyclesService } from './cycles/budget-cycles.service';
import { BudgetCyclesController } from './cycles/budget-cycles.controller';
import { BudgetPlanRepository } from './plans/budget-plan.repository';
import { BudgetPaymentCalculatorService } from './plans/budget-payment-calculator.service';
import { BudgetPlanExcelService } from './plans/budget-plan-excel.service';
import { BudgetPlansService } from './plans/budget-plans.service';
import { BudgetPlansController } from './plans/budget-plans.controller';
import { BudgetControlRepository } from './control/budget-control.repository';
import { BudgetControlService } from './control/budget-control.service';
import { BudgetControlController } from './control/budget-control.controller';
import { BudgetTransactionRepository } from './transactions/budget-transaction.repository';
import { BudgetTransactionsService } from './transactions/budget-transactions.service';
import { BudgetTransactionsController } from './transactions/budget-transactions.controller';
import { BudgetSharedPoolRepository } from './shared-pools/budget-shared-pool.repository';
import { BudgetSharedPoolsService } from './shared-pools/budget-shared-pools.service';
import { BudgetSharedPoolsController } from './shared-pools/budget-shared-pools.controller';
import { ReportsModule } from './reports/reports.module';
import { IeBgpInReviewBudgetProvider } from 'src/webform/ieform/ie-bgp/ie-bgp-in-review.provider';

export const BUDGET_ENTITIES = [
    BudgetCycle,
    BudgetMainType,
    BudgetCategory,
    BudgetPlan,
    BudgetLine,
    BudgetPaymentPlan,
    BudgetTransaction,
    BudgetApprovalRule,
];

const ConfiguredReportsModule = ReportsModule.withInReviewProvider(
    IeBgpInReviewBudgetProvider,
);

@Module({
    imports: [
        TypeOrmModule.forFeature(BUDGET_ENTITIES, 'mitsuConnection'),
        ConfiguredReportsModule,
    ],
    controllers: [
        BudgetCategoriesController,
        BudgetGlMappingController,
        BudgetCyclesController,
        BudgetPlansController,
        BudgetControlController,
        BudgetTransactionsController,
        BudgetSharedPoolsController,
        BudgetApprovalRulesController,
    ],
    providers: [
        BudgetRolesGuard,
        BudgetCategoryRepository,
        BudgetCategoriesService,
        BudgetGlMappingService,
        BudgetCycleRepository,
        BudgetCyclesService,
        BudgetPlanRepository,
        BudgetPaymentCalculatorService,
        BudgetPlanExcelService,
        BudgetPlansService,
        BudgetControlRepository,
        BudgetControlService,
        BudgetTransactionRepository,
        BudgetTransactionsService,
        BudgetSharedPoolRepository,
        BudgetSharedPoolsService,
        BudgetApprovalRulesRepository,
        BudgetApprovalRulesService,
    ],
    exports: [
        TypeOrmModule,
        BudgetCategoryRepository,
        BudgetCategoriesService,
        BudgetGlMappingService,
        BudgetCycleRepository,
        BudgetCyclesService,
        BudgetPlanRepository,
        BudgetPaymentCalculatorService,
        BudgetPlanExcelService,
        BudgetPlansService,
        BudgetControlRepository,
        BudgetControlService,
        BudgetTransactionRepository,
        BudgetTransactionsService,
        BudgetSharedPoolRepository,
        BudgetSharedPoolsService,
        BudgetApprovalRulesRepository,
        BudgetApprovalRulesService,
        ConfiguredReportsModule,
    ],
})
export class BudgetModule {}
