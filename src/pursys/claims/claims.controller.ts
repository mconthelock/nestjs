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
import {
    ClaimFlowHookDto,
    SaveClaimSlipDto,
    ScmVendorResponseDto,
    UpdateClaimPricingDto,
} from './dto/claim-slip.dto';
import { QaSclFlowHookService } from './qa-scl-flow-hook.service';
import { ClaimSearchFilter } from './scm-claims-client.service';

@Controller('pursys/claims')
export class ClaimsController {
    constructor(private readonly qaSclService: QaSclFlowHookService) {}

    @Get('masters')
    getMasters() {
        return this.qaSclService.getMasters();
    }

    @Post('search')
    @HttpCode(HttpStatus.OK)
    search(@Body() filter: ClaimSearchFilter) {
        return this.qaSclService.search(filter || {});
    }

    @Get('by-form/:wfFormKey')
    findByWfFormKey(@Param('wfFormKey') wfFormKey: string) {
        return this.qaSclService.findByWfFormKey(wfFormKey);
    }

    @Get('order/:ordId')
    findByOrder(@Param('ordId', ParseIntPipe) ordId: number) {
        return this.qaSclService.findByOrdId(ordId);
    }

    @Get(':id')
    findOne(@Param('id', ParseIntPipe) id: number) {
        return this.qaSclService.findById(id);
    }

    @Post()
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    saveClaimSlip(@Body() dto: SaveClaimSlipDto) {
        return this.qaSclService.saveClaimSlip(dto);
    }

    @Post(':id/pricing')
    @HttpCode(HttpStatus.OK)
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    updatePricing(
        @Param('id', ParseIntPipe) id: number,
        @Body() dto: UpdateClaimPricingDto,
    ) {
        return this.qaSclService.updateItemPricing(id, dto);
    }

    @Post('flow-hook')
    @HttpCode(HttpStatus.OK)
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    flowHook(@Body() dto: ClaimFlowHookDto) {
        return this.qaSclService.handleFlowHook(dto);
    }

    @Post(':id/approve')
    @HttpCode(HttpStatus.OK)
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    approveClaim(
        @Param('id', ParseIntPipe) id: number,
        @Body() body?: { actorEmpNo?: string; attachments?: any[] },
    ) {
        return this.qaSclService.handleFlowHook({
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
        return this.qaSclService.handleVendorResponse(dto);
    }
}
