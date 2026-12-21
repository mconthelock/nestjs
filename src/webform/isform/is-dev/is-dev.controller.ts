import { Body, Controller, Get, Post, Req, UseInterceptors, UploadedFiles } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { UseForceTransaction, UseTransaction } from 'src/common/decorator/transaction.decorator';
import { getFileUploadInterceptor } from 'src/common/helpers/file-upload.helper';
import { getClientIP } from 'src/common/utils/ip.utils';
import { Request } from 'express';

import { IsDevService } from './is-dev.service';
import { IsDevReportService } from './is-dev-report.service';
import { IsDevGatesService } from './is-dev-gates.service';
import { CreateDeveloperDto } from './dto/create-developer.dto';
import { UpdateDeveloperDto } from './dto/update-developer.dto';
import { SearchIsDevDto } from './dto/search-is-dev.dto';
import { CreateIsDevDto } from './dto/create-is-dev.dto';
import { ReportIsDevDto } from './dto/report-is-dev.dto';
import { CompletionGatesDto } from './dto/completion-gates.dto';

@ApiTags('IS-DEV')
@Controller('form/is/is-dev')
export class IsDevController {
    // private readonly path =
    //     `${process.env.AMEC_FILE_PATH}${process.env.STATE}/Form/PUR/PURVMM/` as string;
    constructor(
        private readonly dev: IsDevService,
        private readonly reportService: IsDevReportService,
        private readonly gatesService: IsDevGatesService,
    ) {}

    // ISDEV_REQUEST
    @Post('search')
    search(@Body() dto: SearchIsDevDto) {
        return this.dev.search(dto);
    }

    @Post('create')
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    @UseInterceptors(getFileUploadInterceptor())
    create(
        @Req() req: Request,
        @Body() dto: CreateIsDevDto,
        @UploadedFiles() files?: Express.Multer.File[],
    ) {
        const ip = getClientIP(req);
        return this.dev.create(ip, dto, files);
    }

    @Post('update')
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    @UseInterceptors(getFileUploadInterceptor())
    update(
        @Req() req: Request,
        @Body() dto: CreateIsDevDto,
        @UploadedFiles() files?: Express.Multer.File[],
    ) {
        const ip = getClientIP(req);
        return this.dev.update(ip, dto, files);
    }

    // ISDEV_DEVELOPER: Set Developer
    @Post('assignment/add')
    async addDeveloper(@Body() dto: CreateDeveloperDto) {
        return this.dev.createDev(dto);
    }

    @Post('assignment/delete')
    async deleteDeveloper(@Body() dto: UpdateDeveloperDto) {
        return this.dev.deleteDev(dto);
    }

    //ISDEV_OBJECTIVE
    @Get('objective/all')
    @ApiOperation({
        summary: 'Get all Objective',
        description: 'Get all IS-DEV Objective',
    })
    findAllObjective() {
        return this.dev.findAllObjective();
    }

    //ISDEV_DEVICE
    @Get('device/all')
    @ApiOperation({
        summary: 'Get all IS Device list',
        description: 'Get all IS-DEV Device list',
    })
    findAllDevice() {
        return this.dev.findAllDeviceMst();
    }

    //LABORCOST
    @Get('laborcost/all')
    findAllLaborcost() {
        return this.dev.findAllLaborcost();
    }

    //Dev Category
    @Get('category/all')
    findAllCategory() {
        return this.dev.findAllCategory();
    }

    //Dev Status & Type
    @Get('status/all')
    findAllStatus() {
        return this.reportService.findAllStatus();
    }

    @Get('type/all')
    findAllType() {
        return this.reportService.findAllType();
    }

    // Overview Report (IS-DEV + IS-FORM1) with server-side org scope
    @Post('report')
    @ApiOperation({
        summary: 'IS-DEV & IS-FORM1 Overview Report',
        description:
            'Returns department/division/all-scoped overview report of IS-DEV and IS-FORM1 requests based on employee org & position.',
    })
    getReport(@Body() dto: ReportIsDevDto) {
        return this.reportService.getReport(dto);
    }

    // Developer Completion Gates (IS-SPEC, IS-UAT, IS-RLS)
    @Post('completion-gates')
    @ApiOperation({
        summary: 'Get Developer Completion Gates (IS-SPEC, IS-UAT, IS-RLS)',
        description:
            'Evaluates per-developer and project-level completion gate status across IS-SPEC, IS-UAT (with requester/user testers), and IS-RLS for a FORM-1 project.',
    })
    getCompletionGates(@Body() dto: CompletionGatesDto) {
        return this.gatesService.getCompletionGates(dto);
    }
}
