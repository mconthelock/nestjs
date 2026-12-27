import { Body, Controller, Post, Req, UploadedFiles, UseInterceptors } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { UseForceTransaction, UseTransaction } from 'src/common/decorator/transaction.decorator';
import { getFileUploadInterceptor } from 'src/common/helpers/file-upload.helper';
import { getClientIP } from 'src/common/utils/ip.utils';

import { IsForm2Service } from './is-form2.service';
import { AutoCreateIsForm2Dto } from './dto/auto-create-is-form2.dto';
import { SearchIsForm2Dto } from './dto/search-is-form2.dto';
import { UpdateIsForm2Dto } from './dto/update-is-form2.dto';
import { ConfirmSpecIsForm2Dto } from './dto/confirm-spec-is-form2.dto';
import { GetPreDraftIsForm2Dto, SavePreDraftIsForm2Dto } from './dto/predraft-is-form2.dto';
import { AddMeetingIsForm2Dto, ListMeetingIsForm2Dto } from './dto/meeting-is-form2.dto';

@ApiTags('IS-FORM2')
@Controller('form/is/is-form2')
export class IsForm2Controller {
    constructor(private readonly isForm2Service: IsForm2Service) {}

    @Post('auto-create')
    @ApiOperation({
        summary: 'Auto-create Draft IS-FORM2 (Specification Confirmation) from FORM-1',
    })
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    autoCreate(@Req() req: Request, @Body() dto: AutoCreateIsForm2Dto) {
        const ip = getClientIP(req);
        return this.isForm2Service.autoCreateFromForm1(dto, ip);
    }

    @Post('search')
    @ApiOperation({ summary: 'Search IS-FORM2 records with FORM-1 reference and attachments' })
    search(@Body() dto: SearchIsForm2Dto) {
        return this.isForm2Service.search(dto);
    }

    @Post('by-form1')
    @ApiOperation({ summary: 'List IS-FORM2 records linked to a specific FORM-1' })
    byForm1(@Body() dto: SearchIsForm2Dto) {
        return this.isForm2Service.findByForm1({
            REF_NFRMNO: Number(dto.REF_NFRMNO),
            REF_VORGNO: dto.REF_VORGNO,
            REF_CYEAR: dto.REF_CYEAR,
            REF_CYEAR2: dto.REF_CYEAR2,
            REF_NRUNNO: Number(dto.REF_NRUNNO),
        });
    }

    @Post('update')
    @ApiOperation({
        summary: 'Update IS-FORM2 Specification, Readiness Checklist & Attachments (Draft or Submit)',
    })
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    @UseInterceptors(getFileUploadInterceptor())
    update(
        @Req() req: Request,
        @Body() dto: UpdateIsForm2Dto,
        @UploadedFiles() files?: Express.Multer.File[],
    ) {
        const ip = getClientIP(req);
        return this.isForm2Service.update(ip, dto, files);
    }

    @Post('confirm-spec')
    @ApiOperation({
        summary: 'Confirm Spec (USER sign-off) or Return; auto-creates Draft IS-FORM3 immediately when USER confirms',
    })
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    confirmSpec(@Req() req: Request, @Body() dto: ConfirmSpecIsForm2Dto) {
        const ip = getClientIP(req);
        return this.isForm2Service.confirmSpec(ip, dto);
    }

    @Post('pre-draft/get')
    @ApiOperation({
        summary: 'Get Pre-Draft specification saved before FORM-1 approval (keyed by FORM-1)',
    })
    getPreDraft(@Body() dto: GetPreDraftIsForm2Dto) {
        return this.isForm2Service.getPreDraft(dto);
    }

    @Post('pre-draft/save')
    @ApiOperation({
        summary: 'Save Pre-Draft specification before FORM-1 approval (keyed by FORM-1)',
    })
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    savePreDraft(@Body() dto: SavePreDraftIsForm2Dto) {
        return this.isForm2Service.savePreDraft(dto);
    }

    @Post('meeting/list')
    @ApiOperation({
        summary: 'List SA Meeting Log (MoM) entries linked to a FORM-1 project',
    })
    listMeetings(@Body() dto: ListMeetingIsForm2Dto) {
        return this.isForm2Service.listMeetings(dto);
    }

    @Post('meeting/add')
    @ApiOperation({
        summary: 'Append an SA Meeting Log (MoM) entry linked to a FORM-1 project',
    })
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    @UseInterceptors(getFileUploadInterceptor())
    addMeeting(
        @Body() dto: AddMeetingIsForm2Dto,
        @UploadedFiles() files?: Express.Multer.File[],
    ) {
        return this.isForm2Service.addMeeting(dto, files);
    }
}
