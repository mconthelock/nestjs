import { Body, Controller, Post, Req } from '@nestjs/common';
import { Request } from 'express';
import { UseForceTransaction, UseTransaction } from 'src/common/decorator/transaction.decorator';
import { getClientIP } from 'src/common/utils/ip.utils';
import { doactionFlowDto } from 'src/webform/flow/dto/doaction-flow.dto';
import { GpUnaService } from './gp-una.service';
import { CronCreateGpUnaDto } from './dto/cron-create-gp-una.dto';
import { SearchGpUnaDto } from './dto/search-gp-una.dto';
import { RefreshGpUnaDto } from './dto/refresh-gp-una.dto';
import { SubmitGpUnaDto } from './dto/submit-gp-una.dto';

@Controller('gpform/gp-una')
export class GpUnaController {
    constructor(private readonly gpUnaService: GpUnaService) {}

    /**
     * Cronjob endpoint (scheduled on the 1st of every month).
     * Creates a Draft GP-UNA monthly uniform stock movement report for the previous month (or specified YEAR/MONTH).
     */
    @Post('cron-create')
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    cronCreate(@Body() dto: CronCreateGpUnaDto, @Req() req: Request) {
        const ip = getClientIP(req);
        return this.gpUnaService.cronCreate(dto, ip);
    }

    @Post('search')
    search(@Body() dto: SearchGpUnaDto) {
        return this.gpUnaService.search(dto);
    }

    /**
     * Requester clicks "Update Data" while form is in Draft status to recalculate report & regenerate Excel attachment.
     */
    @Post('refresh')
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    refreshData(@Body() dto: RefreshGpUnaDto) {
        return this.gpUnaService.refreshData(dto);
    }

    /**
     * Requester submits Draft GP-UNA form into the approval workflow.
     */
    @Post('submit')
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    submitDraft(@Body() dto: SubmitGpUnaDto, @Req() req: Request) {
        const ip = getClientIP(req);
        return this.gpUnaService.submitDraft(dto, ip);
    }

    /**
     * Approver actions (approve / reject / return).
     */
    @Post('approve')
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    approve(@Body() dto: doactionFlowDto, @Req() req: Request) {
        const ip = getClientIP(req);
        return this.gpUnaService.approve(dto, ip);
    }
}
