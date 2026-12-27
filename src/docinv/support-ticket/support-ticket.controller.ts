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
    CreateSupportIssueKbDto,
    CreateSupportTicketDto,
    SearchSupportIssueKbDto,
    SearchSupportTicketDto,
    UpdateSupportIssueKbDto,
    UpdateSupportTicketDto,
} from './dto/support-ticket.dto';
import { SupportTicketService } from './support-ticket.service';

@ApiTags('DOCINV Support Ticket')
@Controller('docinv/support-ticket')
export class SupportTicketController {
    constructor(private readonly service: SupportTicketService) {}

    @Get()
    @ApiOperation({ summary: 'List ad-hoc support tickets (Phone / Email / Walk-in / Chat)' })
    listTickets(@Query() query: SearchSupportTicketDto) {
        return this.service.listTickets(query);
    }

    @Get('summary')
    @ApiOperation({ summary: 'Get KPI summary of support tickets' })
    getSummary(@Query() query: SearchSupportTicketDto) {
        return this.service.getSummary(query);
    }

    // ------------------------------------------------------------------------
    // Common Issue Knowledge Base (KB)
    // ------------------------------------------------------------------------

    @Get('kb')
    @ApiOperation({ summary: 'List common support issues (FAQ / templates)' })
    listKbIssues(@Query() query: SearchSupportIssueKbDto) {
        return this.service.listKbIssues(query);
    }

    @Post('kb')
    @ApiOperation({ summary: 'Create a common support issue template' })
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    createKbIssue(@Body() dto: CreateSupportIssueKbDto) {
        return this.service.createKbIssue(dto);
    }

    @Patch('kb/:issueId')
    @ApiOperation({ summary: 'Update a common support issue template' })
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    updateKbIssue(
        @Param('issueId', ParseIntPipe) issueId: number,
        @Body() dto: UpdateSupportIssueKbDto,
    ) {
        return this.service.updateKbIssue(issueId, dto);
    }

    @Post('kb/:issueId/use')
    @ApiOperation({ summary: 'Increment usage counter when a common issue is selected' })
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    recordKbUse(@Param('issueId', ParseIntPipe) issueId: number) {
        return this.service.recordKbUse(issueId);
    }

    @Delete('kb/:issueId')
    @ApiOperation({ summary: 'Delete a common support issue template' })
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    deleteKbIssue(@Param('issueId', ParseIntPipe) issueId: number) {
        return this.service.deleteKbIssue(issueId);
    }

    @Get(':id')
    @ApiOperation({ summary: 'Get support ticket detail by ID' })
    getTicket(@Param('id', ParseIntPipe) id: number) {
        return this.service.getTicket(id);
    }

    @Post()
    @ApiOperation({ summary: 'Create a quick support ticket log' })
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    createTicket(@Body() dto: CreateSupportTicketDto) {
        return this.service.createTicket(dto);
    }

    @Patch(':id')
    @ApiOperation({ summary: 'Update a quick support ticket log' })
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    updateTicket(
        @Param('id', ParseIntPipe) id: number,
        @Body() dto: UpdateSupportTicketDto,
    ) {
        return this.service.updateTicket(id, dto);
    }

    @Delete(':id')
    @ApiOperation({ summary: 'Delete a quick support ticket log' })
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    deleteTicket(@Param('id', ParseIntPipe) id: number) {
        return this.service.deleteTicket(id);
    }
}
