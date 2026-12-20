import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { BudgetRolesGuard } from '../common/budget-rbac';
import { BudgetControlService } from './budget-control.service';
import { CheckYtdBudgetDto } from './dto/check-ytd-budget.dto';

@Controller('budget/control')
@UseGuards(BudgetRolesGuard)
export class BudgetControlController {
    constructor(private readonly service: BudgetControlService) {}

    @Post('check-ytd')
    checkYtd(@Body() dto: CheckYtdBudgetDto) {
        return this.service.checkYtd(dto);
    }
}
