import {
    Body,
    Controller,
    Delete,
    Get,
    Param,
    ParseIntPipe,
    Patch,
    Post,
    Query,
    Req,
    UseGuards,
} from '@nestjs/common';
import { UseTransaction } from 'src/common/decorator/transaction.decorator';
import { BudgetRolesGuard, extractBudgetActor } from '../common/budget-rbac';
import { BudgetApprovalRulesService } from './budget-approval-rules.service';
import { CreateBudgetApprovalRuleDto } from './dto/create-budget-approval-rule.dto';
import { UpdateBudgetApprovalRuleDto } from './dto/update-budget-approval-rule.dto';
import { QueryBudgetApprovalRuleDto } from './dto/query-budget-approval-rule.dto';

@Controller('budget/approval-rules')
@UseGuards(BudgetRolesGuard)
export class BudgetApprovalRulesController {
    constructor(private readonly service: BudgetApprovalRulesService) {}

    @Get()
    findAll(@Query() query: QueryBudgetApprovalRuleDto) {
        return this.service.findAll(query);
    }

    @Get(':id')
    findOne(@Param('id', ParseIntPipe) id: number) {
        return this.service.findOne(id);
    }

    @Post()
    @UseTransaction('mitsuConnection')
    create(@Body() dto: CreateBudgetApprovalRuleDto, @Req() req: any) {
        return this.service.create(dto, extractBudgetActor(req));
    }

    @Patch(':id')
    @UseTransaction('mitsuConnection')
    update(
        @Param('id', ParseIntPipe) id: number,
        @Body() dto: UpdateBudgetApprovalRuleDto,
        @Req() req: any,
    ) {
        return this.service.update(id, dto, extractBudgetActor(req));
    }

    @Delete(':id')
    @UseTransaction('mitsuConnection')
    remove(@Param('id', ParseIntPipe) id: number) {
        return this.service.remove(id);
    }
}
