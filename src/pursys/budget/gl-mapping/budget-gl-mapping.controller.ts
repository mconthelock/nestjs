import {
    Body,
    Controller,
    Get,
    Param,
    ParseIntPipe,
    Patch,
    Post,
    Query,
    UseGuards,
} from '@nestjs/common';
import { UseTransaction } from 'src/common/decorator/transaction.decorator';
import {
    BudgetRole,
    BudgetRoles,
    BudgetRolesGuard,
} from '../common/budget-rbac';
import { BudgetGlMappingService } from './budget-gl-mapping.service';
import { GlMappingQueryDto } from './dto/gl-mapping-query.dto';
import { UpdateGlMappingDto } from './dto/update-gl-mapping.dto';
import { BulkGlMappingDto } from './dto/bulk-gl-mapping.dto';

@Controller('budget/gl-mapping')
@UseGuards(BudgetRolesGuard)
@BudgetRoles(BudgetRole.ACCOUNTING)
export class BudgetGlMappingController {
    constructor(private readonly service: BudgetGlMappingService) {}

    @Get()
    listMappings(@Query() query: GlMappingQueryDto) {
        return this.service.listMappings(query);
    }

    @Patch(':categoryId')
    @UseTransaction('mitsuConnection')
    updateMapping(
        @Param('categoryId', ParseIntPipe) categoryId: number,
        @Body() dto: UpdateGlMappingDto,
    ) {
        return this.service.updateMapping(categoryId, dto);
    }

    @Post('bulk')
    @UseTransaction('mitsuConnection')
    bulkUpdateMappings(@Body() dto: BulkGlMappingDto) {
        return this.service.bulkUpdateMappings(dto);
    }
}
