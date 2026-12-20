import {
    Controller,
    Get,
    Param,
    ParseIntPipe,
    Query,
    UseGuards,
} from '@nestjs/common';
import { BudgetRolesGuard } from '../common/budget-rbac';
import { BudgetSharedPoolsService } from './budget-shared-pools.service';
import { SharedPoolConsumersQueryDto } from './dto/shared-pool-consumers-query.dto';
import { SharedPoolsQueryDto } from './dto/shared-pools-query.dto';

@Controller('budget/shared-pools')
@UseGuards(BudgetRolesGuard)
export class BudgetSharedPoolsController {
    constructor(private readonly service: BudgetSharedPoolsService) {}

    @Get()
    listSharedPools(@Query() query: SharedPoolsQueryDto) {
        return this.service.listSharedPools(query);
    }

    @Get(':categoryId/consumers')
    getPoolConsumers(
        @Param('categoryId', ParseIntPipe) categoryId: number,
        @Query() query: SharedPoolConsumersQueryDto,
    ) {
        return this.service.getPoolConsumers(categoryId, query);
    }
}
