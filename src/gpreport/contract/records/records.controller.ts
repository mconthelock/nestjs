import {
    Body,
    Controller,
    Delete,
    Get,
    Param,
    ParseIntPipe,
    Patch,
    Post,
    Query,
    Req,
    Res,
    UploadedFile,
    UseGuards,
    UseInterceptors,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { createReadStream } from 'fs';
import type { Response } from 'express';
import { UseTransaction } from 'src/common/decorator/transaction.decorator';
import { FiltersDto } from 'src/common/dto/filter.dto';
import { getFileUploadInterceptor } from 'src/common/helpers/file-upload.helper';
import { buildContentDisposition, getMimeType } from 'src/common/utils/files.utils';
import { RecordsService } from './records.service';
import { CreateRecordDto } from './dto/create-record.dto';
import { UpdateRecordDto } from './dto/update-record.dto';
import { QueryRecordDto } from './dto/query-record.dto';
import { SoftDeleteRecordDto } from './dto/soft-delete-record.dto';
import { UploadAttachmentDto } from './dto/upload-attachment.dto';

@UseGuards(AuthGuard('jwt'))
@Controller('contract/records')
export class RecordsController {
    constructor(private readonly recordsService: RecordsService) {}

    private getLoginUser(req: any): string | undefined {
        return req?.user?.userid ?? req?.user?.user?.users;
    }

    @Get()
    findAll(@Query() query: QueryRecordDto) {
        return this.recordsService.findAll(query);
    }

    @Post('search')
    search(@Body() filters: FiltersDto) {
        return this.recordsService.search(filters);
    }

    @Get('dashboard/summary')
    getDashboardSummary(@Query() query: QueryRecordDto) {
        return this.recordsService.getDashboardSummary(query);
    }

    @Get('dashboard/charts')
    getDashboardCharts(@Query() query: QueryRecordDto) {
        return this.recordsService.getDashboardCharts(query);
    }

    @Get('export')
    async exportExcel(@Query() query: QueryRecordDto, @Res() res: Response) {
        const { buffer, filename } = await this.recordsService.exportExcel(query);
        res.setHeader(
            'Content-Type',
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        );
        res.setHeader('Content-Disposition', buildContentDisposition(filename, 'download'));
        res.send(buffer);
    }

    @Post('sync-status')
    @UseTransaction('mitsuConnection')
    syncLifecycleStatuses(@Req() req: any) {
        return this.recordsService.syncLifecycleStatuses(this.getLoginUser(req));
    }

    @Get('files/:fileId')
    async streamAttachment(
        @Param('fileId', ParseIntPipe) fileId: number,
        @Query('mode') mode: string = 'open',
        @Res() res: Response,
    ) {
        const attachment = await this.recordsService.getAttachmentFile(fileId);
        const mimeType = attachment.MIME_TYPE || getMimeType(attachment.ORIG_FILE_NAME);
        res.setHeader('Content-Type', mimeType);
        res.setHeader(
            'Content-Disposition',
            buildContentDisposition(attachment.ORIG_FILE_NAME, mode),
        );
        createReadStream(attachment.FILE_PATH).pipe(res);
    }

    @Delete('files/:fileId')
    @UseTransaction('mitsuConnection')
    removeAttachment(
        @Param('fileId', ParseIntPipe) fileId: number,
        @Body('REMARK') remark: string | undefined,
        @Req() req: any,
    ) {
        return this.recordsService.removeAttachment(fileId, this.getLoginUser(req), remark);
    }

    @Get(':id/files')
    getAttachments(@Param('id', ParseIntPipe) id: number) {
        return this.recordsService.getAttachments(id);
    }

    @Post(':id/files')
    @UseTransaction('mitsuConnection')
    @UseInterceptors(getFileUploadInterceptor('file'))
    uploadAttachment(
        @Param('id', ParseIntPipe) id: number,
        @UploadedFile() file: Express.Multer.File,
        @Body() dto: UploadAttachmentDto,
        @Req() req: any,
    ) {
        return this.recordsService.uploadAttachment(id, file, dto, this.getLoginUser(req));
    }

    @Get(':id/audit-logs')
    getAuditLogs(@Param('id', ParseIntPipe) id: number) {
        return this.recordsService.getAuditLogs(id);
    }

    @Get(':id')
    findOne(@Param('id', ParseIntPipe) id: number) {
        return this.recordsService.findOne(id);
    }

    @Post()
    @UseTransaction('mitsuConnection')
    create(@Body() createRecordDto: CreateRecordDto, @Req() req: any) {
        return this.recordsService.create(createRecordDto, this.getLoginUser(req));
    }

    @Patch(':id')
    @UseTransaction('mitsuConnection')
    update(
        @Param('id', ParseIntPipe) id: number,
        @Body() updateRecordDto: UpdateRecordDto,
        @Req() req: any,
    ) {
        return this.recordsService.update(id, updateRecordDto, this.getLoginUser(req));
    }

    @Delete(':id')
    @UseTransaction('mitsuConnection')
    remove(
        @Param('id', ParseIntPipe) id: number,
        @Body() dto: SoftDeleteRecordDto,
        @Req() req: any,
    ) {
        return this.recordsService.remove(id, dto, this.getLoginUser(req));
    }
}
