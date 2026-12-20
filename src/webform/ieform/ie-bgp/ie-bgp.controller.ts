import {
    Body,
    Controller,
    Get,
    Param,
    ParseIntPipe,
    Post,
    Query,
    Req,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import {
    UseForceTransaction,
    UseTransaction,
} from 'src/common/decorator/transaction.decorator';
import { getClientIP } from 'src/common/utils/ip.utils';
import { extractBudgetActor } from 'src/pursys/budget/common/budget-rbac';
import { IeBgpActionDto } from './dto/action-ie-bgp.dto';
import { ListIeBgpQueryDto } from './dto/ie-bgp-query.dto';
import { SaveIeBgpDraftDto } from './dto/save-ie-bgp-draft.dto';
import { IeBgpFormKey } from './ie-bgp.repository';
import { IeBgpService } from './ie-bgp.service';

@ApiTags('IE-BGP')
@Controller('webform/ieform/ie-bgp')
export class IeBgpController {
    constructor(private readonly ieBgpService: IeBgpService) {}

    @Get()
    @ApiOperation({ summary: 'List IE-BGP budget planning forms' })
    listForms(@Query() query: ListIeBgpQueryDto, @Req() req: Request) {
        return this.ieBgpService.listForms(query, extractBudgetActor(req));
    }

    @Get(':nfrmno/:vorgno/:cyear/:cyear2/:nrunno')
    @ApiOperation({
        summary:
            'Get IE-BGP form detail, payment plans, prior-cycle diff, and Documents Form flow',
    })
    getFormDetail(
        @Param('nfrmno', ParseIntPipe) nfrmno: number,
        @Param('vorgno') vorgno: string,
        @Param('cyear') cyear: string,
        @Param('cyear2') cyear2: string,
        @Param('nrunno', ParseIntPipe) nrunno: number,
    ) {
        const key: IeBgpFormKey = {
            NFRMNO: nfrmno,
            VORGNO: vorgno,
            CYEAR: cyear,
            CYEAR2: cyear2,
            NRUNNO: nrunno,
        };
        return this.ieBgpService.getFormDetail(key);
    }

    @Post('draft')
    @ApiOperation({
        summary:
            'Save or replace an IE-BGP draft (header, details, payment plans) with MYR/FYR lock guard',
    })
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    saveDraft(@Body() dto: SaveIeBgpDraftDto, @Req() req: Request) {
        return this.ieBgpService.saveDraft(
            dto,
            extractBudgetActor(req),
            getClientIP(req),
        );
    }

    @Post(':nfrmno/:vorgno/:cyear/:cyear2/:nrunno/submit')
    @ApiOperation({
        summary:
            'Submit IE-BGP draft (DRAFT -> IN_REVIEW) and initiate Documents Form flow',
    })
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    submitForm(
        @Param('nfrmno', ParseIntPipe) nfrmno: number,
        @Param('vorgno') vorgno: string,
        @Param('cyear') cyear: string,
        @Param('cyear2') cyear2: string,
        @Param('nrunno', ParseIntPipe) nrunno: number,
        @Body() dto: IeBgpActionDto,
        @Req() req: Request,
    ) {
        const key: IeBgpFormKey = {
            NFRMNO: nfrmno,
            VORGNO: vorgno,
            CYEAR: cyear,
            CYEAR2: cyear2,
            NRUNNO: nrunno,
        };
        return this.ieBgpService.submitForm(
            key,
            dto,
            extractBudgetActor(req),
            getClientIP(req),
        );
    }

    @Post(':nfrmno/:vorgno/:cyear/:cyear2/:nrunno/approve')
    @ApiOperation({
        summary:
            'Advance IE-BGP approval flow; atomically publish to BUDGET_PLANS/LINES/PAYMENT_PLANS on final approval',
    })
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    approveForm(
        @Param('nfrmno', ParseIntPipe) nfrmno: number,
        @Param('vorgno') vorgno: string,
        @Param('cyear') cyear: string,
        @Param('cyear2') cyear2: string,
        @Param('nrunno', ParseIntPipe) nrunno: number,
        @Body() dto: IeBgpActionDto,
        @Req() req: Request,
    ) {
        const key: IeBgpFormKey = {
            NFRMNO: nfrmno,
            VORGNO: vorgno,
            CYEAR: cyear,
            CYEAR2: cyear2,
            NRUNNO: nrunno,
        };
        return this.ieBgpService.approveForm(
            key,
            dto,
            extractBudgetActor(req),
            getClientIP(req),
        );
    }

    @Post(':nfrmno/:vorgno/:cyear/:cyear2/:nrunno/reject')
    @ApiOperation({
        summary: 'Reject IE-BGP form (IN_REVIEW -> REJECTED)',
    })
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    rejectForm(
        @Param('nfrmno', ParseIntPipe) nfrmno: number,
        @Param('vorgno') vorgno: string,
        @Param('cyear') cyear: string,
        @Param('cyear2') cyear2: string,
        @Param('nrunno', ParseIntPipe) nrunno: number,
        @Body() dto: IeBgpActionDto,
        @Req() req: Request,
    ) {
        const key: IeBgpFormKey = {
            NFRMNO: nfrmno,
            VORGNO: vorgno,
            CYEAR: cyear,
            CYEAR2: cyear2,
            NRUNNO: nrunno,
        };
        return this.ieBgpService.rejectForm(
            key,
            dto,
            extractBudgetActor(req),
            getClientIP(req),
        );
    }
}
