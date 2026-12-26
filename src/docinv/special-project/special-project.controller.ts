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
    BulkCreateSpecialProjectTaskItemsDto,
    BulkCreateSpecialProjectTasksDto,
    CreateSpecialProjectDto,
    CreateSpecialProjectLogDto,
    CreateSpecialProjectTaskDto,
    CreateSpecialProjectTaskItemDto,
    SearchSpecialProjectDto,
    UpdateSpecialProjectDto,
    UpdateSpecialProjectLogDto,
    UpdateSpecialProjectTaskDto,
    UpdateSpecialProjectTaskItemDto,
} from './dto/special-project.dto';
import { SpecialProjectService } from './special-project.service';

@ApiTags('DOCINV Special Project')
@Controller('docinv/special-project')
export class SpecialProjectController {
    constructor(private readonly service: SpecialProjectService) {}

    // ------------------------------------------------------------------------
    // PROJECTS
    // ------------------------------------------------------------------------

    @Get()
    @ApiOperation({ summary: 'List special projects with tasks and work logs' })
    listProjects(@Query() query: SearchSpecialProjectDto) {
        return this.service.listProjects(query);
    }

    @Get('my-tasks/:empno')
    @ApiOperation({
        summary: 'List special projects & tasks assigned to an employee (owner or task PIC)',
    })
    listMyAssignments(
        @Param('empno') empno: string,
        @Query('FISCAL_YEAR') fiscalYear?: string,
    ) {
        const fy = fiscalYear ? Number(fiscalYear) : undefined;
        return this.service.listMyAssignments(
            empno,
            Number.isFinite(fy) ? fy : undefined,
        );
    }

    @Get(':id')
    @ApiOperation({ summary: 'Get special project detail by ID' })
    getProject(@Param('id', ParseIntPipe) id: number) {
        return this.service.getProject(id);
    }

    @Post()
    @ApiOperation({ summary: 'Create a special project (with optional initial tasks)' })
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    createProject(@Body() dto: CreateSpecialProjectDto) {
        return this.service.createProject(dto);
    }

    @Patch(':id')
    @ApiOperation({ summary: 'Update a special project' })
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    updateProject(
        @Param('id', ParseIntPipe) id: number,
        @Body() dto: UpdateSpecialProjectDto,
    ) {
        return this.service.updateProject(id, dto);
    }

    @Delete(':id')
    @ApiOperation({ summary: 'Delete a special project and its tasks/logs' })
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    deleteProject(@Param('id', ParseIntPipe) id: number) {
        return this.service.deleteProject(id);
    }

    // ------------------------------------------------------------------------
    // TASKS / PHASES
    // ------------------------------------------------------------------------

    @Post(':id/tasks')
    @ApiOperation({ summary: 'Add a task/phase to a special project' })
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    createTask(
        @Param('id', ParseIntPipe) id: number,
        @Body() dto: CreateSpecialProjectTaskDto,
    ) {
        return this.service.createTask(id, dto);
    }

    @Post(':id/tasks/bulk')
    @ApiOperation({ summary: 'Bulk import tasks/phases into a special project (e.g. from Excel)' })
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    bulkCreateTasks(
        @Param('id', ParseIntPipe) id: number,
        @Body() dto: BulkCreateSpecialProjectTasksDto,
    ) {
        return this.service.bulkCreateTasks(id, dto);
    }

    @Patch('tasks/:taskId')
    @ApiOperation({ summary: 'Update a special project task/phase' })
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    updateTask(
        @Param('taskId', ParseIntPipe) taskId: number,
        @Body() dto: UpdateSpecialProjectTaskDto,
    ) {
        return this.service.updateTask(taskId, dto);
    }

    @Delete('tasks/:taskId')
    @ApiOperation({ summary: 'Delete a special project task/phase' })
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    deleteTask(@Param('taskId', ParseIntPipe) taskId: number) {
        return this.service.deleteTask(taskId);
    }

    // ------------------------------------------------------------------------
    // TASK SUB-ITEMS (PIC-LEVEL DETAILED PLAN)
    // ------------------------------------------------------------------------

    @Post('tasks/:taskId/items')
    @ApiOperation({ summary: 'Add a PIC sub-plan item under a special project task/phase' })
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    createTaskItem(
        @Param('taskId', ParseIntPipe) taskId: number,
        @Body() dto: CreateSpecialProjectTaskItemDto,
    ) {
        return this.service.createTaskItem(taskId, dto);
    }

    @Post('tasks/:taskId/items/bulk')
    @ApiOperation({ summary: 'Bulk import PIC sub-plan items under a special project task/phase (e.g. from Excel)' })
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    bulkCreateTaskItems(
        @Param('taskId', ParseIntPipe) taskId: number,
        @Body() dto: BulkCreateSpecialProjectTaskItemsDto,
    ) {
        return this.service.bulkCreateTaskItems(taskId, dto);
    }

    @Patch('task-items/:itemId')
    @ApiOperation({ summary: 'Update a PIC sub-plan item' })
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    updateTaskItem(
        @Param('itemId', ParseIntPipe) itemId: number,
        @Body() dto: UpdateSpecialProjectTaskItemDto,
    ) {
        return this.service.updateTaskItem(itemId, dto);
    }

    @Delete('task-items/:itemId')
    @ApiOperation({ summary: 'Delete a PIC sub-plan item' })
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    deleteTaskItem(@Param('itemId', ParseIntPipe) itemId: number) {
        return this.service.deleteTaskItem(itemId);
    }

    // ------------------------------------------------------------------------
    // WORK LOGS
    // ------------------------------------------------------------------------

    @Post(':id/logs')
    @ApiOperation({
        summary: 'Record actual working hours & progress update for a special project/task',
    })
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    createLog(
        @Param('id', ParseIntPipe) id: number,
        @Body() dto: CreateSpecialProjectLogDto,
    ) {
        return this.service.createLog(id, dto);
    }

    @Patch('logs/:logId')
    @ApiOperation({ summary: 'Update a special project work log entry' })
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    updateLog(
        @Param('logId', ParseIntPipe) logId: number,
        @Body() dto: UpdateSpecialProjectLogDto,
    ) {
        return this.service.updateLog(logId, dto);
    }

    @Delete('logs/:logId')
    @ApiOperation({ summary: 'Delete a special project work log entry' })
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    deleteLog(@Param('logId', ParseIntPipe) logId: number) {
        return this.service.deleteLog(logId);
    }
}
