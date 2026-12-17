import { Controller, Post, Body, Get, Req } from '@nestjs/common';
import { Request } from 'express';
import { UseForceTransaction, UseTransaction } from 'src/common/decorator/transaction.decorator';
import { getClientIP } from 'src/common/utils/ip.utils';
import { doactionFlowDto } from 'src/webform/flow/dto/doaction-flow.dto';
import { GpUnfService } from './gp-unf.service';
import { SearchGpUnfDto } from './dto/search-gp-unf.dto';
import { CreateGpUnfDto } from './dto/create-gp-unf.dto';
import { ReviseGpUnfQtyDto } from './dto/revise-gp-unf-qty.dto';
import { IssueNewEmployeeDto } from './dto/issue-new-employee.dto';

@Controller('gpform/gp-unf')
export class GpUnfController {
    constructor(private readonly gpUnfService: GpUnfService) {}

    @Get('types')
    getTypes() {
        return this.gpUnfService.getTypes();
    }

    @Post('search')
    search(@Body() searchGpUnfDto: SearchGpUnfDto) {
        return this.gpUnfService.search(searchGpUnfDto);
    }

    @Post('create')
    @UseTransaction('mitsuConnection')
    create(@Body() createGpUnfDto: CreateGpUnfDto, @Req() req: Request) {
        const ip = getClientIP(req);
        return this.gpUnfService.create(createGpUnfDto, ip);
    }

    @Post('approve')
    @UseTransaction('mitsuConnection')
    approve(@Body() data: doactionFlowDto, @Req() req: Request) {
        const ip = getClientIP(req);
        return this.gpUnfService.approve(data, ip);
    }

    @Post('revise-qty')
    @UseTransaction('mitsuConnection')
    reviseQty(@Body() dto: ReviseGpUnfQtyDto) {
        return this.gpUnfService.reviseQty(dto);
    }

    @Post('issue-new-employee')
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    issueNewEmployee(@Body() dto: IssueNewEmployeeDto, @Req() req: Request) {
        const ip = getClientIP(req);
        return this.gpUnfService.issueNewEmployee(dto, ip);
    }

    @Post('uniform-view')
    getUniformView(@Body() options?: any) {
        return this.gpUnfService.getUniformView(options);
    }

    @Get('category')
    getCategory() {
        return this.gpUnfService.getCategory();
    }

    @Post('size')
    getSize(@Body() options?: any) {
        return this.gpUnfService.getSize(options);
    }
}
