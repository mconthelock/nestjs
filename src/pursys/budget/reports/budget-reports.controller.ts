import {
    Controller,
    Get,
    Param,
    Query,
    Req,
    Res,
    UseGuards,
} from '@nestjs/common';
import { Response } from 'express';
import {
    BudgetRole,
    BudgetRoles,
    BudgetRolesGuard,
    extractBudgetActor,
} from '../common/budget-rbac';
import { BudgetReportsExcelService } from './budget-reports-excel.service';
import { BudgetReportsService } from './budget-reports.service';
import {
    ActualVsBudgetQueryDto,
    CashFlowReportQueryDto,
    DashboardQueryDto,
    ExportReportQueryDto,
    FiveYearReportQueryDto,
    SharedPoolUsageReportQueryDto,
    VarianceReportQueryDto,
} from './dto/report-queries.dto';

const EXCEL_MIME_TYPE =
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

@Controller('budget')
@UseGuards(BudgetRolesGuard)
export class BudgetReportsController {
    constructor(
        private readonly reportsService: BudgetReportsService,
        private readonly excelService: BudgetReportsExcelService,
    ) {}

    @Get('dashboard')
    getDashboard(@Query() query: DashboardQueryDto, @Req() req: any) {
        return this.reportsService.getDashboard(
            query,
            extractBudgetActor(req),
        );
    }

    @Get('reports/actual-vs-budget')
    getActualVsBudget(
        @Query() query: ActualVsBudgetQueryDto,
        @Req() req: any,
    ) {
        return this.reportsService.getActualVsBudgetReport(
            query,
            extractBudgetActor(req),
        );
    }

    @Get('reports/variance')
    getVariance(@Query() query: VarianceReportQueryDto, @Req() req: any) {
        return this.reportsService.getVarianceReport(
            query,
            extractBudgetActor(req),
        );
    }

    @Get('reports/five-year')
    getFiveYear(@Query() query: FiveYearReportQueryDto, @Req() req: any) {
        return this.reportsService.getFiveYearReport(
            query,
            extractBudgetActor(req),
        );
    }

    @Get('reports/shared-pool-usage')
    getSharedPoolUsage(
        @Query() query: SharedPoolUsageReportQueryDto,
        @Req() req: any,
    ) {
        return this.reportsService.getSharedPoolUsageReport(
            query,
            extractBudgetActor(req),
        );
    }

    @Get('reports/cash-flow')
    @BudgetRoles(BudgetRole.ACCOUNTING, BudgetRole.MANAGEMENT)
    getCashFlow(@Query() query: CashFlowReportQueryDto, @Req() req: any) {
        return this.reportsService.getCashFlowReport(
            query,
            extractBudgetActor(req),
        );
    }

    @Get('reports/:reportType/export')
    async exportReport(
        @Param('reportType') reportType: string,
        @Query() query: ExportReportQueryDto,
        @Req() req: any,
        @Res() res: Response,
    ) {
        const { buffer, filename } = await this.excelService.exportReport(
            reportType,
            query,
            extractBudgetActor(req),
        );
        res.setHeader('Content-Type', EXCEL_MIME_TYPE);
        res.setHeader(
            'Content-Disposition',
            `attachment; filename="${filename}"`,
        );
        res.send(buffer);
    }
}
