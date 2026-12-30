import {
    Body,
    Controller,
    Get,
    HttpCode,
    HttpStatus,
    Param,
    Post,
    Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { OrdersService } from './orders.service';

@Controller('pursys/orders')
export class OrdersController {
    constructor(private readonly ordersService: OrdersService) {}

    @Post('search')
    @HttpCode(HttpStatus.OK)
    search(@Body() dto: Record<string, any>) {
        return this.ordersService.search(dto);
    }

    @Post('report')
    @HttpCode(HttpStatus.OK)
    report(@Body() dto: Record<string, any>) {
        return this.ordersService.search(dto);
    }

    @Get('kpis')
    getKpis() {
        return this.ordersService.getKpis();
    }

    @Get(':id')
    findOne(@Param('id') id: string) {
        return this.ordersService.findOne(id);
    }

    @Get(':id/audit-logs')
    getAuditLogs(@Param('id') id: string) {
        return this.ordersService.getAuditLogs(id);
    }

    @Get(':id/audit-logs/export')
    async exportAuditLogsCsv(@Param('id') id: string, @Res() res: Response) {
        const { buffer, contentType, contentDisposition } =
            await this.ordersService.exportAuditLogsCsv(id);
        res.setHeader('Content-Type', contentType);
        res.setHeader(
            'Content-Disposition',
            contentDisposition || `attachment; filename="Audit_PO_${id}.csv"`,
        );
        res.send(buffer);
    }

    @Get(':id/export/pdf')
    async exportPoPdf(@Param('id') id: string, @Res() res: Response) {
        const { buffer, contentType, contentDisposition } =
            await this.ordersService.exportPoPdf(id);
        res.setHeader('Content-Type', contentType);
        res.setHeader(
            'Content-Disposition',
            contentDisposition || `attachment; filename="PO_${id}.pdf"`,
        );
        res.send(buffer);
    }

    @Get(':id/export/edi')
    exportPoEdi(@Param('id') id: string) {
        return this.ordersService.exportPoEdi(id);
    }

    @Post(':id/revise')
    @HttpCode(HttpStatus.CREATED)
    reviseOrder(
        @Param('id') id: string,
        @Body() body?: { actorName?: string; empNo?: string },
    ) {
        return this.ordersService.reviseOrder(id, body);
    }
}
