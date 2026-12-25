import {
    Body,
    Controller,
    Get,
    Post,
    Query,
    Req,
    UploadedFiles,
    UseInterceptors,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { UseForceTransaction, UseTransaction } from 'src/common/decorator/transaction.decorator';
import { getFileUploadInterceptor } from 'src/common/helpers/file-upload.helper';
import { getClientIP } from 'src/common/utils/ip.utils';

import { IsMoService } from './is-mo.service';
import { CreateIsMoDto } from './dto/create-is-mo.dto';
import { SearchIsMoDto } from './dto/search-is-mo.dto';
import { UpdateSupportIsMoDto } from './dto/update-support-is-mo.dto';
import { AssignPlanIsMoDto } from './dto/assign-plan-is-mo.dto';

@ApiTags('IS-MO')
@Controller('form/is/is-mo')
export class IsMoController {
    constructor(private readonly isMoService: IsMoService) {}

    @Get('computers')
    @ApiOperation({
        summary: 'List computer names from SWRULE.pcdetail',
        description: 'Returns distinct computer names (PC_NAME, UID_ID) for IS-MO Select2 dropdown.',
    })
    getComputers(@Query('q') search?: string) {
        return this.isMoService.getComputers(search);
    }

    @Post('search')
    @ApiOperation({ summary: 'Search IS-MO requests with form, flow, files, and support info' })
    search(@Body() dto: SearchIsMoDto) {
        return this.isMoService.search(dto);
    }

    @Post('create')
    @ApiOperation({ summary: 'Create IS-MO request (supports Draft and file attachments)' })
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    @UseInterceptors(getFileUploadInterceptor())
    create(
        @Req() req: Request,
        @Body() dto: CreateIsMoDto,
        @UploadedFiles() files?: Express.Multer.File[],
    ) {
        const ip = getClientIP(req);
        return this.isMoService.create(ip, dto, files);
    }

    @Post('update')
    @ApiOperation({ summary: 'Update IS-MO draft request and optionally submit to Webflow' })
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    @UseInterceptors(getFileUploadInterceptor())
    update(
        @Req() req: Request,
        @Body() dto: CreateIsMoDto,
        @UploadedFiles() files?: Express.Multer.File[],
    ) {
        const ip = getClientIP(req);
        return this.isMoService.update(ip, dto, files);
    }

    @Post('plan/update')
    @ApiOperation({
        summary: 'Assign worker and work schedule (Step CEXTDATA = 01)',
        description: 'Sets SUPPORT_PIC, PLAN_START_DATE, PLAN_END_DATE, and PLAN_HOURS on IS-MO request.',
    })
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    updatePlan(@Body() dto: AssignPlanIsMoDto) {
        return this.isMoService.updatePlan(dto);
    }

    @Post('support/update')
    @ApiOperation({ summary: 'Save Support team resolution details on IS-MO request' })
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    updateSupport(@Body() dto: UpdateSupportIsMoDto) {
        return this.isMoService.updateSupport(dto);
    }
}
