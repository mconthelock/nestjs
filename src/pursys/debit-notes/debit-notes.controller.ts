import {
    Body,
    Controller,
    Get,
    HttpCode,
    HttpStatus,
    Param,
    ParseIntPipe,
    Post,
    Query,
} from '@nestjs/common';
import {
    UseForceTransaction,
    UseTransaction,
} from 'src/common/decorator/transaction.decorator';
import { DebitNoteSearchFilter } from './debit-notes.repository';
import { DebitNotesService } from './debit-notes.service';
import {
    CreateDraftFromClaimDto,
    DebitNoteFlowHookDto,
    SaveDebitNoteDto,
} from './dto/debit-note.dto';
import { PurDbnFlowHookService } from './pur-dbn-flow-hook.service';

@Controller('pursys/debit-notes')
export class DebitNotesController {
    constructor(
        private readonly debitNotesService: DebitNotesService,
        private readonly flowHookService: PurDbnFlowHookService,
    ) {}

    @Post('search')
    @HttpCode(HttpStatus.OK)
    search(@Body() filter: DebitNoteSearchFilter) {
        return this.debitNotesService.search(filter || {});
    }

    @Get('prefill/claim/:claimSlipId')
    prefillByClaimId(
        @Param('claimSlipId', ParseIntPipe) claimSlipId: number,
        @Query('vatRate') vatRate?: string,
    ) {
        return this.debitNotesService.getPrefillFromClaim({
            claimSlipId,
            vatRate: vatRate !== undefined ? Number(vatRate) : 0,
        });
    }

    @Get('prefill/scl/:sclNo')
    prefillBySclNo(
        @Param('sclNo') sclNo: string,
        @Query('vatRate') vatRate?: string,
    ) {
        return this.debitNotesService.getPrefillFromClaim({
            sclNo,
            vatRate: vatRate !== undefined ? Number(vatRate) : 0,
        });
    }

    @Get('by-form/:wfFormKey')
    findByWfFormKey(@Param('wfFormKey') wfFormKey: string) {
        return this.debitNotesService.findByWfFormKey(wfFormKey);
    }

    @Get('order/:ordId')
    findByOrder(@Param('ordId', ParseIntPipe) ordId: number) {
        return this.debitNotesService.findByOrdId(ordId);
    }

    @Get(':id')
    findOne(@Param('id', ParseIntPipe) id: number) {
        return this.debitNotesService.findById(id);
    }

    @Post('from-claim')
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    createDraftFromClaim(@Body() dto: CreateDraftFromClaimDto) {
        return this.debitNotesService.createDraftFromClaim(dto);
    }

    @Post()
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    saveDebitNote(@Body() dto: SaveDebitNoteDto) {
        return this.debitNotesService.saveDebitNote(dto);
    }

    @Post('flow-hook')
    @HttpCode(HttpStatus.OK)
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    flowHook(@Body() dto: DebitNoteFlowHookDto) {
        return this.flowHookService.handleFlowHook(dto);
    }

    @Post(':id/approve')
    @HttpCode(HttpStatus.OK)
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    approveDebitNote(
        @Param('id', ParseIntPipe) id: number,
        @Body() body?: { actorEmpNo?: string; accNotifyEmails?: string[] },
    ) {
        return this.flowHookService.handleFlowHook({
            debitNoteId: id,
            action: 'APPROVED',
            actorEmpNo: body?.actorEmpNo,
            accNotifyEmails: body?.accNotifyEmails,
        });
    }
}
