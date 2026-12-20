import {
    Body,
    Controller,
    Get,
    Param,
    ParseIntPipe,
    Patch,
    Post,
    Query,
    Req,
    UseGuards,
} from '@nestjs/common';
import {
    UseForceTransaction,
    UseTransaction,
} from 'src/common/decorator/transaction.decorator';
import {
    BudgetRole,
    BudgetRoles,
    BudgetRolesGuard,
    extractBudgetActor,
} from '../common/budget-rbac';
import { BudgetCyclesService } from './budget-cycles.service';
import { CreateBudgetCycleDto } from './dto/create-cycle.dto';
import { UpdateBudgetCycleDto } from './dto/update-cycle.dto';
import { RolloverBudgetCycleDto } from './dto/rollover-cycle.dto';

@Controller('budget/cycles')
@UseGuards(BudgetRolesGuard)
export class BudgetCyclesController {
    constructor(private readonly service: BudgetCyclesService) {}

    @Get()
    listCycles(@Query('fiscalYear') fiscalYear?: string) {
        const parsed = fiscalYear ? Number(fiscalYear) : undefined;
        return this.service.listCycles(
            parsed && !Number.isNaN(parsed) ? parsed : undefined,
        );
    }

    @Post()
    @BudgetRoles(BudgetRole.ACCOUNTING)
    @UseTransaction('mitsuConnection')
    createCycle(@Body() dto: CreateBudgetCycleDto, @Req() req: any) {
        return this.service.createCycle(dto, extractBudgetActor(req));
    }

    @Patch(':id')
    @BudgetRoles(BudgetRole.ACCOUNTING)
    @UseTransaction('mitsuConnection')
    updateCycle(
        @Param('id', ParseIntPipe) id: number,
        @Body() dto: UpdateBudgetCycleDto,
    ) {
        return this.service.updateCycle(id, dto);
    }

    @Post(':id/rollover')
    @BudgetRoles(BudgetRole.ACCOUNTING)
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    rolloverCycle(
        @Param('id', ParseIntPipe) id: number,
        @Body() dto?: RolloverBudgetCycleDto,
    ) {
        return this.service.rolloverCycle(id, dto);
    }
}
