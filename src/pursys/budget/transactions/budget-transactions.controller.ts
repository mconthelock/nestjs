import { Body, Controller, Get, Post, Query, Req, UseGuards } from '@nestjs/common';
import {
    UseForceTransaction,
    UseTransaction,
} from 'src/common/decorator/transaction.decorator';
import { BudgetRolesGuard, extractBudgetActor } from '../common/budget-rbac';
import { BudgetTransactionsService } from './budget-transactions.service';
import { ActualBudgetTransactionDto } from './dto/actual-budget-transaction.dto';
import { CommitBudgetTransactionDto } from './dto/commit-budget-transaction.dto';
import { ListBudgetTransactionsQueryDto } from './dto/list-budget-transactions-query.dto';
import { ReleaseBudgetTransactionDto } from './dto/release-budget-transaction.dto';

@Controller('budget/transactions')
@UseGuards(BudgetRolesGuard)
export class BudgetTransactionsController {
    constructor(private readonly service: BudgetTransactionsService) {}

    @Get()
    listTransactions(
        @Query() query: ListBudgetTransactionsQueryDto,
        @Req() req: any,
    ) {
        return this.service.listTransactions(query, extractBudgetActor(req));
    }

    @Post('commit')
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    commit(@Body() dto: CommitBudgetTransactionDto, @Req() req: any) {
        return this.service.commit(dto, extractBudgetActor(req));
    }

    @Post('release')
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    release(@Body() dto: ReleaseBudgetTransactionDto, @Req() req: any) {
        return this.service.release(dto, extractBudgetActor(req));
    }

    @Post('actual')
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    actual(@Body() dto: ActualBudgetTransactionDto, @Req() req: any) {
        return this.service.actual(dto, extractBudgetActor(req));
    }
}
