import {
    Body,
    Controller,
    Get,
    Param,
    ParseIntPipe,
    Post,
    Query,
    Req,
    Res,
    UploadedFile,
    UseGuards,
    UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Response } from 'express';
import { memoryStorage } from 'multer';
import {
    UseForceTransaction,
    UseTransaction,
} from 'src/common/decorator/transaction.decorator';
import { BudgetRolesGuard, extractBudgetActor } from '../common/budget-rbac';
import { BudgetPlansService } from './budget-plans.service';
import { ListBudgetPlansQueryDto } from './dto/list-plans-query.dto';
import { PaymentPreviewDto } from './dto/payment-preview.dto';

const EXCEL_MIME_TYPE =
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

@Controller('budget/plans')
@UseGuards(BudgetRolesGuard)
export class BudgetPlansController {
    constructor(private readonly service: BudgetPlansService) {}

    @Get()
    listPlans(@Query() query: ListBudgetPlansQueryDto, @Req() req: any) {
        return this.service.listPlans(query, extractBudgetActor(req));
    }

    @Post('payment-preview')
    previewPayments(@Body() dto: PaymentPreviewDto) {
        return this.service.previewPayments(dto);
    }

    @Get(':id')
    getPlanWorkspace(
        @Param('id', ParseIntPipe) id: number,
        @Req() req: any,
    ) {
        return this.service.getPlanWorkspace(id, extractBudgetActor(req));
    }

    @Get(':id/excel-template')
    async downloadExcelTemplate(
        @Param('id', ParseIntPipe) id: number,
        @Req() req: any,
        @Res() res: Response,
    ) {
        const { buffer, filename } = await this.service.generateExcelTemplate(
            id,
            extractBudgetActor(req),
        );
        res.setHeader('Content-Type', EXCEL_MIME_TYPE);
        res.setHeader(
            'Content-Disposition',
            `attachment; filename="${filename}"`,
        );
        res.send(buffer);
    }

    @Post(':id/excel-import/validate')
    @UseInterceptors(
        FileInterceptor('file', {
            storage: memoryStorage(),
            limits: { fileSize: 10 * 1024 * 1024 },
        }),
    )
    validateExcelImport(
        @Param('id', ParseIntPipe) id: number,
        @UploadedFile() file: Express.Multer.File,
        @Req() req: any,
    ) {
        return this.service.validateExcelImport(
            id,
            file,
            extractBudgetActor(req),
        );
    }

    @Post(':id/excel-import')
    @UseInterceptors(
        FileInterceptor('file', {
            storage: memoryStorage(),
            limits: { fileSize: 10 * 1024 * 1024 },
        }),
    )
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    importExcel(
        @Param('id', ParseIntPipe) id: number,
        @UploadedFile() file: Express.Multer.File,
        @Req() req: any,
    ) {
        return this.service.importExcel(id, file, extractBudgetActor(req));
    }
}
