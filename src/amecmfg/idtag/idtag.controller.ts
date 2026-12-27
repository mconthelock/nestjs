import {
    Body,
    Controller,
    Get,
    HttpCode,
    HttpStatus,
    Param,
    Post,
    UploadedFiles,
    UseInterceptors,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { UseTransaction } from 'src/common/decorator/transaction.decorator';
import { getFileUploadInterceptor } from 'src/common/helpers/file-upload.helper';

import { IdtagService } from './idtag.service';
import { PrintedService } from './printed/printed.service';
import { PrintedNcService } from './printed/printedNc.service';
import { PrintedTopLabelService } from './printed/printedTopLabel.service';
import { PrintedMergeService } from './printed/printedMerge.service';
import { PrintedCnService } from './printed/printedCn.service';
import { IdtagDailyReportService } from './printed/idtag-daily-report.service';

import { SearchIdtagFilesDto } from './printed/dto/search-idtag-file.dto';
import { DailyIdtagReportDto } from './printed/dto/daily-idtag-report.dto';

@ApiTags('AS400 - ID Tag')
@Controller('idtag')
export class IdtagController {
    constructor(
        private readonly tag: IdtagService,
        private readonly printed: PrintedService,
        private readonly nc: PrintedNcService,
        private readonly label: PrintedTopLabelService,
        private readonly merge: PrintedMergeService,
        private readonly cn: PrintedCnService,
        private readonly dailyReport: IdtagDailyReportService,
    ) {}

    @Post('daily-report')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({
        summary: 'Send daily ID Tag print report email with Excel attachment',
    })
    async sendDailyReport(@Body() body: DailyIdtagReportDto = {}) {
        return this.dailyReport.sendDailyReport(body);
    }

    @Post('schd')
    findBySchd(@Body() body: { schd: string; schdp?: string }) {
        return this.tag.findBySchd(body.schd, body.schdp);
    }

    @Get('bmdate/:date')
    findByBMDate(@Param('date') date: string) {
        return this.tag.findByBMDate(date);
    }

    @Get('all')
    findAll() {
        return this.tag.findAll();
    }

    @Post('f110kp')
    findf110kpBySchd(@Body() body: { schd: string; p?: string }) {
        return this.tag.findf110kpBySchd(body.schd, body.p);
    }

    @Get('DetailByTag/:tag')
    findDetailByTag(@Param('tag') tag: string) {
        return this.tag.findDetailByTag(tag);
    }

    @Get('shop/:schd/:schdp/:shop')
    @ApiOperation({
        summary: 'Get AMEC Calendar by specify Start date and End date',
    })
    async findByShop(
        @Param('schd') schd: string,
        @Param('schdp') schdp: string,
        @Param('shop') shop: string,
    ) {
        const data = await this.tag.findBySchd(schd, schdp);
        const result = data
            .map((item) => {
                const newItem = { ...item };
                newItem.tags = item.tags.filter((tag) => {
                    return tag.process.some((pc) => pc.F02R03.substring(0, 2) === shop);
                });
                return newItem;
            })
            .filter((item) => item.tags.length > 0);
        return result;
    }

    @Get('jun')
    async getWeekList() {
        return this.tag.getWeekList();
    }

    //Print PDF on ITADMIN Project
    @Get('print-master')
    async findAllFolder() {
        return this.printed.findMaster();
    }

    @Post('print-list')
    @UseTransaction('mitsuConnection')
    async getPrintPfd(
        @Body()
        body: SearchIdtagFilesDto,
    ) {
        return this.printed.findAllFiles(body);
    }

    @Get('print-stats')
    async getPrintStatsCurrent() {
        return this.printed.getMonthlyStats();
    }

    @Get('print-stats/:month')
    async getPrintStatsByMonth(@Param('month') month: string) {
        return this.printed.getMonthlyStats(month);
    }

    @Post('process-pdf')
    @UseInterceptors(getFileUploadInterceptor('files[]', true, 20))
    async processPdfDocument(
        @UploadedFiles() files: Express.Multer.File[],
        @Body()
        body: {
            schd_number: string;
            schd_txt: string;
            schd_p: string;
            filedir: string;
            bmdate: string;
        },
    ) {
        return this.printed.processPdfDocument(body, files);
    }

    @Get('download/:id')
    @UseTransaction('mitsuConnection')
    async downloadFile(@Param('id') id: number) {
        return this.printed.downloadFile(id);
    }

    @Get('process-logs/:id')
    async processPdfLog(@Param('id') id: number) {
        return this.printed.findFilesLog(id);
    }

    @Get('delete/:id')
    @UseTransaction('mitsuConnection')
    async deletePdf(@Param('id') id: number) {
        return this.printed.deletePdf(id);
    }

    @Post('update-files')
    @UseTransaction('mitsuConnection')
    async updatePrintedStatus(@Body() body: { files: number; status: number }) {
        return this.printed.updatePrintFileStatus(body.files, body.status);
    }

    //Job scheduling for NC Detail
    @Get('notify-nc-detail')
    async notifyNcDetail() {
        return this.nc.notifyNcDetail();
    }

    @Get('process-nc-detail')
    async processNcDetail() {
        return this.nc.processNcDetail();
    }

    // Test Printed
    @Get('compress')
    async compressPdf() {
        return this.merge.compressPdfWithGhostscript(
            '\\\\amecnas\\AMECWEB\\IDTAG\\PRINT\\202608CP4\\SUB\\TAGSUB\\1786358989242-200045879.pdf',
        );
    }

    @Get('lable/:fileID')
    async printLabel(@Param('fileID') fileID: number) {
        return this.label.processLabelDetail(fileID);
    }

    @Get('cn/:fileID')
    async printCn(@Param('fileID') fileID: number) {
        return this.cn.putCNNo(fileID);
    }

    @Post('read-pdf')
    @UseInterceptors(getFileUploadInterceptor('files[]', true, 20))
    async readPdfDocument(
        @UploadedFiles() files: Express.Multer.File[],
        @Body()
        body: {
            schd_number: string;
            schd_txt: string;
            schd_p: string;
            filedir: string;
            bmdate: string;
        },
    ) {
        return this.printed.readPdfDocument(body, files);
    }

    @Get('update-pr')
    async updatePr() {
        return this.printed.updatePr();
    }
}
