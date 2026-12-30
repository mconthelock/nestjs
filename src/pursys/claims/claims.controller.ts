import {
    Body,
    Controller,
    Get,
    HttpCode,
    HttpStatus,
    Param,
    ParseIntPipe,
    Post,
} from '@nestjs/common';
import {
    UseForceTransaction,
    UseTransaction,
} from 'src/common/decorator/transaction.decorator';
import { ClaimSearchFilter } from './claims.repository';
import {
    ClaimFlowHookDto,
    SaveClaimSlipDto,
    ScmVendorResponseDto,
} from './dto/claim-slip.dto';
import { QcSclFlowHookService } from './qc-scl-flow-hook.service';

@Controller('pursys/claims')
export class ClaimsController {
    constructor(private readonly qcSclService: QcSclFlowHookService) {}

    @Get('masters')
    getMasters() {
        return this.qcSclService.getMasters();
    }

    @Post('search')
    @HttpCode(HttpStatus.OK)
    search(@Body() filter: ClaimSearchFilter) {
        return this.qcSclService.search(filter || {});
    }

    @Get('by-form/:wfFormKey')
    findByWfFormKey(@Param('wfFormKey') wfFormKey: string) {
        return this.qcSclService.findByWfFormKey(wfFormKey);
    }

    @Get('order/:ordId')
    findByOrder(@Param('ordId', ParseIntPipe) ordId: number) {
        return this.qcSclService.findByOrdId(ordId);
    }

    @Get(':id')
    findOne(@Param('id', ParseIntPipe) id: number) {
        return this.qcSclService.findById(id);
    }

    @Post()
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    saveClaimSlip(@Body() dto: SaveClaimSlipDto) {
        return this.qcSclService.saveClaimSlip(dto);
    }

    @Post('flow-hook')
    @HttpCode(HttpStatus.OK)
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    flowHook(@Body() dto: ClaimFlowHookDto) {
        return this.qcSclService.handleFlowHook(dto);
    }

    @Post(':id/approve')
    @HttpCode(HttpStatus.OK)
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    approveClaim(
        @Param('id', ParseIntPipe) id: number,
        @Body() body?: { actorEmpNo?: string; attachments?: any[] },
    ) {
        return this.qcSclService.handleFlowHook({
            claimSlipId: id,
            action: 'APPROVED',
            actorEmpNo: body?.actorEmpNo,
            attachments: body?.attachments,
        });
    }

    @Post('scm-vendor-response')
    @HttpCode(HttpStatus.OK)
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    scmVendorResponse(@Body() dto: ScmVendorResponseDto) {
        return this.qcSclService.handleVendorResponse(dto);
    }
}
