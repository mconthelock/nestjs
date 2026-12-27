import { Body, Controller, Post, Req } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { UseForceTransaction, UseTransaction } from 'src/common/decorator/transaction.decorator';
import { getClientIP } from 'src/common/utils/ip.utils';

import { IsForm4Service } from './is-form4.service';
import { SearchIsForm4Dto } from './dto/search-is-form4.dto';
import { AutoCreateIsForm4Dto } from './dto/auto-create-is-form4.dto';
import { SaveIsForm4Dto } from './dto/save-is-form4.dto';

@ApiTags('IS-FORM4')
@Controller('form/is/is-form4')
export class IsForm4Controller {
    constructor(private readonly isForm4Service: IsForm4Service) {}

    @Post('search')
    @ApiOperation({
        summary: 'Search IS-FORM4 records with FORM-1 reference, financial breakdown & actual benefits',
    })
    search(@Body() dto: SearchIsForm4Dto) {
        return this.isForm4Service.search(dto);
    }

    @Post('by-form1')
    @ApiOperation({ summary: 'List IS-FORM4 records linked to a specific FORM-1 / IS-DEV' })
    byForm1(@Body() dto: SearchIsForm4Dto) {
        return this.isForm4Service.findByForm1({
            REF_NFRMNO: Number(dto.REF_NFRMNO),
            REF_VORGNO: dto.REF_VORGNO,
            REF_CYEAR: dto.REF_CYEAR,
            REF_CYEAR2: dto.REF_CYEAR2,
            REF_NRUNNO: Number(dto.REF_NRUNNO),
        });
    }

    @Post('auto-create')
    @ApiOperation({
        summary:
            'Auto-create IS-FORM4 from completed FORM-1 / IS-DEV directly into Wait for Approve of FORM-1 REQBY',
    })
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    autoCreate(@Req() req: Request, @Body() dto: AutoCreateIsForm4Dto) {
        const ip = getClientIP(req);
        return this.isForm4Service.autoCreateFromForm1(dto, ip);
    }

    @Post('run-due-job')
    @ApiOperation({
        summary:
            'Manually trigger the 1-month post-completion auto-create job for eligible FORM-1 / IS-DEV projects',
    })
    runDueJob() {
        return this.isForm4Service.autoCreateDueEvaluations();
    }

    @Post('save')
    @ApiOperation({ summary: 'Save Actual Benefit progress without completing workflow' })
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    save(@Body() dto: SaveIsForm4Dto) {
        return this.isForm4Service.save(dto);
    }

    @Post('submit')
    @ApiOperation({ summary: 'Save Actual Benefit & execute workflow approval action' })
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    submit(@Req() req: Request, @Body() dto: SaveIsForm4Dto) {
        const ip = getClientIP(req);
        return this.isForm4Service.submit(ip, dto);
    }
}
