import { Body, Controller, Post, Req, UploadedFiles, UseInterceptors } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { UseForceTransaction, UseTransaction } from 'src/common/decorator/transaction.decorator';
import { getFileUploadInterceptor } from 'src/common/helpers/file-upload.helper';
import { getClientIP } from 'src/common/utils/ip.utils';

import { IsUatService } from './is-uat.service';
import { CreateIsUatDto } from './dto/create-is-uat.dto';
import { SearchIsUatDto } from './dto/search-is-uat.dto';
import { SubmitUatResultDto } from './dto/submit-checksheet-result.dto';

@ApiTags('IS-UAT')
@Controller('form/is/is-uat')
export class IsUatController {
    constructor(private readonly isUatService: IsUatService) {}

    @Post('create')
    @ApiOperation({
        summary:
            'Create IS-UAT form with Webflow co-approval flow matching selected testers, checksheet items, and attachments',
    })
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    @UseInterceptors(getFileUploadInterceptor())
    create(
        @Req() req: Request,
        @Body() dto: CreateIsUatDto,
        @UploadedFiles() files?: Express.Multer.File[],
    ) {
        const ip = getClientIP(req);
        return this.isUatService.create(ip, dto, files);
    }

    @Post('search')
    @ApiOperation({ summary: 'Search IS-UAT records with testers, checksheets, flow, and attachments' })
    search(@Body() dto: SearchIsUatDto) {
        return this.isUatService.search(dto);
    }

    @Post('by-form1')
    @ApiOperation({ summary: 'List IS-UAT records linked to a specific FORM-1' })
    byForm1(@Body() dto: SearchIsUatDto) {
        return this.isUatService.findByForm1({
            REF_NFRMNO: Number(dto.REF_NFRMNO),
            REF_VORGNO: dto.REF_VORGNO,
            REF_CYEAR: dto.REF_CYEAR,
            REF_CYEAR2: dto.REF_CYEAR2,
            REF_NRUNNO: Number(dto.REF_NRUNNO),
        });
    }

    @Post('submit-result')
    @ApiOperation({
        summary: 'Save per-tester UAT checksheet results and return aggregated >= 80% summary',
    })
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    submitResult(@Body() dto: SubmitUatResultDto) {
        return this.isUatService.submitResult(dto);
    }
}
