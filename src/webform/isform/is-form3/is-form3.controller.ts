import { Body, Controller, Post, Req } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { UseForceTransaction, UseTransaction } from 'src/common/decorator/transaction.decorator';
import { getClientIP } from 'src/common/utils/ip.utils';

import { IsForm3Service } from './is-form3.service';
import { AutoCreateIsForm3Dto } from './dto/auto-create-is-form3.dto';
import { SearchIsForm3Dto } from './dto/search-is-form3.dto';
import { UpdateIsForm3Dto } from './dto/update-is-form3.dto';
import { GetPreDraftIsForm3Dto, SavePreDraftIsForm3Dto } from './dto/predraft-is-form3.dto';

@ApiTags('IS-FORM3')
@Controller('form/is/is-form3')
export class IsForm3Controller {
    constructor(private readonly isForm3Service: IsForm3Service) {}

    @Post('auto-create')
    @ApiOperation({
        summary: 'Auto-create draft IS-FORM3 form(s) from FORM-1 assigned developers',
    })
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    autoCreate(@Req() req: Request, @Body() dto: AutoCreateIsForm3Dto) {
        const ip = getClientIP(req);
        return this.isForm3Service.autoCreateFromForm1(dto, ip);
    }

    @Post('search')
    @ApiOperation({ summary: 'Search IS-FORM3 records with schedules and FORM-1 reference' })
    search(@Body() dto: SearchIsForm3Dto) {
        return this.isForm3Service.search(dto);
    }

    @Post('workload')
    @ApiOperation({ summary: 'Get active IS-FORM3 developer workload timeline records' })
    workload(@Body() dto: SearchIsForm3Dto) {
        return this.isForm3Service.getWorkload(dto);
    }

    @Post('by-form1')
    @ApiOperation({ summary: 'List all IS-FORM3 records linked to a specific FORM-1' })
    byForm1(@Body() dto: SearchIsForm3Dto) {
        return this.isForm3Service.findByForm1({
            REF_NFRMNO: Number(dto.REF_NFRMNO),
            REF_VORGNO: dto.REF_VORGNO,
            REF_CYEAR: dto.REF_CYEAR,
            REF_CYEAR2: dto.REF_CYEAR2,
            REF_NRUNNO: Number(dto.REF_NRUNNO),
        });
    }

    @Post('update')
    @ApiOperation({ summary: 'Update IS-FORM3 schedule details (Save Draft or Submit)' })
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    update(@Req() req: Request, @Body() dto: UpdateIsForm3Dto) {
        const ip = getClientIP(req);
        return this.isForm3Service.update(ip, dto);
    }

    @Post('pre-draft/get')
    @ApiOperation({
        summary: 'Get Pre-Plan schedule rows saved by assigned developer before FORM-2 confirmation',
    })
    getPreDraft(@Body() dto: GetPreDraftIsForm3Dto) {
        return this.isForm3Service.getPreDraft(dto);
    }

    @Post('pre-draft/save')
    @ApiOperation({
        summary: 'Save Pre-Plan schedule rows for an assigned developer before FORM-2 confirmation',
    })
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    savePreDraft(@Body() dto: SavePreDraftIsForm3Dto) {
        return this.isForm3Service.savePreDraft(dto);
    }

    @Post('progress')
    @ApiOperation({
        summary: 'Update task progress (TASK_STATUS, PROGRESS, ACTUAL_HOURS, REMARK) on FORM-3',
    })
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    updateProgress(@Body() dto: UpdateIsForm3Dto) {
        return this.isForm3Service.updateProgress(dto);
    }
}
