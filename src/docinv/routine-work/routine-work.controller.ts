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
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
    UseForceTransaction,
    UseTransaction,
} from 'src/common/decorator/transaction.decorator';
import {
    BulkCheckInRoutineDto,
    CheckInRoutineDto,
    CreateRoutineTaskDto,
    QueryDailyRoutineDto,
    QueryRoutineLogsDto,
    SearchRoutineTaskDto,
    UpdateRoutineTaskDto,
} from './dto/routine-work.dto';
import { RoutineWorkService } from './routine-work.service';

@ApiTags('DOCINV Routine Work')
@Controller('docinv/routine-work')
export class RoutineWorkController {
    constructor(private readonly service: RoutineWorkService) {}

    // ------------------------------------------------------------------------
    // ROUTINE TASK MASTER
    // ------------------------------------------------------------------------

    @Get('tasks')
    @ApiOperation({ summary: 'List routine work task templates' })
    listTasks(@Query() query: SearchRoutineTaskDto) {
        return this.service.listTasks(query);
    }

    @Get('tasks/:id')
    @ApiOperation({ summary: 'Get routine work task template by ID' })
    getTask(@Param('id', ParseIntPipe) id: number) {
        return this.service.getTask(id);
    }

    @Post('tasks')
    @ApiOperation({ summary: 'Create a routine work task template' })
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    createTask(@Body() dto: CreateRoutineTaskDto) {
        return this.service.createTask(dto);
    }

    @Patch('tasks/:id')
    @ApiOperation({ summary: 'Update a routine work task template' })
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    updateTask(
        @Param('id', ParseIntPipe) id: number,
        @Body() dto: UpdateRoutineTaskDto,
    ) {
        return this.service.updateTask(id, dto);
    }

    @Delete('tasks/:id')
    @ApiOperation({ summary: 'Delete a routine work task template and its logs' })
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    deleteTask(@Param('id', ParseIntPipe) id: number) {
        return this.service.deleteTask(id);
    }

    // ------------------------------------------------------------------------
    // DAILY CHECK-IN & LOGS
    // ------------------------------------------------------------------------

    @Get('daily')
    @ApiOperation({ summary: 'Get daily routine check-in sheet for a date' })
    getDailySheet(@Query() query: QueryDailyRoutineDto) {
        return this.service.getDailySheet(query);
    }

    @Post('logs/checkin')
    @ApiOperation({ summary: '1-click upsert check-in for a routine task on a date' })
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    checkIn(@Body() dto: CheckInRoutineDto) {
        return this.service.checkIn(dto);
    }

    @Post('logs/bulk-checkin')
    @ApiOperation({ summary: '1-click bulk check-in (Done All) for multiple routine tasks' })
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    bulkCheckIn(@Body() dto: BulkCheckInRoutineDto) {
        return this.service.bulkCheckIn(dto);
    }

    @Get('logs')
    @ApiOperation({ summary: 'Query routine work check-in history logs' })
    listLogs(@Query() query: QueryRoutineLogsDto) {
        return this.service.listLogs(query);
    }

    @Delete('logs/:logId')
    @ApiOperation({ summary: 'Undo/delete a routine check-in log entry' })
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    deleteLog(@Param('logId', ParseIntPipe) logId: number) {
        return this.service.deleteLog(logId);
    }
}
