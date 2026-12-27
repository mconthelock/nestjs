import {
    UseInterceptors,
    UploadedFiles,
    Controller,
    Post,
    Body,
    Get,
    Param,
    HttpCode,
    HttpStatus,
} from '@nestjs/common';

import { getFileUploadInterceptor } from 'src/common/helpers/file-upload.helper';
import { PrintedService } from './printed/printed.service';
import { PisDailyReportService } from './printed/pis-daily-report.service';
import { UseTransaction } from 'src/common/decorator/transaction.decorator';
import { SearchPisFilesDto } from './printed/dto/search-pis-file.dto';
import { DailyPisReportDto } from './printed/dto/daily-pis-report.dto';

@Controller('pis')
export class PisController {
    constructor(
        private readonly printed: PrintedService,
        private readonly dailyReport: PisDailyReportService,
    ) {}

    @Post('daily-report')
    @HttpCode(HttpStatus.OK)
    async sendDailyReport(@Body() body: DailyPisReportDto = {}) {
        return this.dailyReport.sendDailyReport(body);
    }

    @Post('print-list')
    @UseTransaction('mitsuConnection')
    async getPrintPfd(
        @Body()
        body: SearchPisFilesDto,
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

    @Post('update-files')
    @UseTransaction('mitsuConnection')
    async updatePrinted(@Body() body: { files: number; status: number }) {
        return this.printed.updatePrint(body.files, body.status);
    }

    @Get('delete/:id')
    @UseTransaction('mitsuConnection')
    async deletePdf(@Param('id') id: number) {
        return this.printed.deletePdf(id);
    }

    // @Get('test')
    // async test() {
    //     return this.printed.processLableSpecial();
    // }
}
