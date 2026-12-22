import { Body, Controller, Post, Req, UploadedFiles, UseInterceptors } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { UseForceTransaction, UseTransaction } from 'src/common/decorator/transaction.decorator';
import { getFileUploadInterceptor } from 'src/common/helpers/file-upload.helper';
import { getClientIP } from 'src/common/utils/ip.utils';

import { IsSpecService } from './is-spec.service';
import { CreateIsSpecDto } from './dto/create-is-spec.dto';
import { SearchIsSpecDto } from './dto/search-is-spec.dto';

@ApiTags('IS-SPEC')
@Controller('form/is/is-spec')
export class IsSpecController {
    constructor(private readonly isSpecService: IsSpecService) {}

    @Post('create')
    @ApiOperation({
        summary: 'Create IS-SPEC form with Webflow approval flow, specification details, and attachments',
    })
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    @UseInterceptors(getFileUploadInterceptor())
    create(
        @Req() req: Request,
        @Body() dto: CreateIsSpecDto,
        @UploadedFiles() files?: Express.Multer.File[],
    ) {
        const ip = getClientIP(req);
        return this.isSpecService.create(ip, dto, files);
    }

    @Post('search')
    @ApiOperation({ summary: 'Search IS-SPEC records with flow and attachments' })
    search(@Body() dto: SearchIsSpecDto) {
        return this.isSpecService.search(dto);
    }

    @Post('by-form1')
    @ApiOperation({ summary: 'List IS-SPEC records linked to a specific FORM-1' })
    byForm1(@Body() dto: SearchIsSpecDto) {
        return this.isSpecService.findByForm1({
            REF_NFRMNO: Number(dto.REF_NFRMNO),
            REF_VORGNO: dto.REF_VORGNO,
            REF_CYEAR: dto.REF_CYEAR,
            REF_CYEAR2: dto.REF_CYEAR2,
            REF_NRUNNO: Number(dto.REF_NRUNNO),
        });
    }
}
