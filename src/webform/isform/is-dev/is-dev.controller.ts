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
import { UpdatePlanYearDto } from './dto/update-plan-year.dto';
import { UpdateItgcDto } from './dto/update-itgc.dto';
import { CloseDeveloperJobDto } from './dto/close-developer-job.dto';
import { SearchIsDevDto } from './dto/search-is-dev.dto';
import { CreateIsDevDto } from './dto/create-is-dev.dto';
import { CancelIsDevDto } from './dto/cancel-is-dev.dto';
import { PostponeIsDevDto } from './dto/postpone-is-dev.dto';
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

    @Post('cancel')
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    @ApiOperation({
        summary: 'Cancel IS-DEV project (SA)',
        description: 'Cancels an IS-DEV project with a mandatory cancellation reason.',
    })
    cancel(@Req() req: Request, @Body() dto: CancelIsDevDto) {
        const ip = getClientIP(req);
        return this.dev.cancel(ip, dto);
    }

    @Post('postpone')
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    @ApiOperation({
        summary: 'Postpone IS-DEV project (SA)',
        description:
            'Postpones an IS-DEV project with a mandatory reason and creates a next-year workplan.',
    })
    postpone(@Req() req: Request, @Body() dto: PostponeIsDevDto) {
        const ip = getClientIP(req);
        return this.dev.postpone(ip, dto);
    }

    // ISDEV_DEVELOPER: Set Developer
    @Post('plan-year/update')
    async updatePlanYear(@Body() dto: UpdatePlanYearDto) {
        return this.dev.updatePlanYear(dto);
    }

    @Post('itgc/update')
    @ApiOperation({
        summary: 'Update IS_ITGC flag on IS-DEV request (SA)',
        description: 'Sets IS_ITGC (0 or 1) on an IS-DEV request.',
    })
    async updateItgc(@Body() dto: UpdateItgcDto) {
        return this.dev.updateItgc(dto);
    }

    @Post('assignment/add')
    async addDeveloper(@Body() dto: CreateDeveloperDto) {
        return this.dev.createDev(dto);
    }

    @Post('assignment/delete')
    async deleteDeveloper(@Body() dto: UpdateDeveloperDto) {
        return this.dev.deleteDev(dto);
    }

    @Post('assignment/close')
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    @ApiOperation({
        summary: 'Close assigned developer job (overview-only / type 3)',
        description:
            'Records actual start/end date, hours spent, and Confirm Sheet No. (mandatory when IS_ITGC = 1). Automatically marks ISDEV_REQUEST completed and approves the IS-DEV flow when all assigned developers close their jobs.',
    })
    async closeDeveloperJob(@Req() req: Request, @Body() dto: CloseDeveloperJobDto) {
        const ip = getClientIP(req);
        return this.dev.closeDeveloperJob(ip, dto);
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
    @UseTransaction('mitsuConnection')
    @ApiOperation({
        summary: 'Get Developer Completion Gates (IS-SPEC, IS-UAT, IS-RLS)',
        description:
            'Evaluates per-developer and project-level completion gate status across IS-SPEC, IS-UAT (with requester/user testers), and IS-RLS for a FORM-1 project. Automatically marks ISDEV_REQUEST completed when all assigned developers pass all 3 gates.',
    })
    getCompletionGates(@Body() dto: CompletionGatesDto) {
        return this.gatesService.getCompletionGates(dto);
    }
}
