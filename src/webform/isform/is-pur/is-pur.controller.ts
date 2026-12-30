import { Body, Controller, Get, Post, Query, Req } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import {
    UseForceTransaction,
    UseTransaction,
} from 'src/common/decorator/transaction.decorator';
import { getClientIP } from 'src/common/utils/ip.utils';
import { IsPurService } from './is-pur.service';
import {
    ApproveProvisionIsPurDto,
    CreateIsPurDto,
    SearchIsPurDto,
} from './dto/is-pur.dto';

@ApiTags('IS-PUR')
@Controller('form/is/is-pur')
export class IsPurController {
    constructor(private readonly isPurService: IsPurService) {}

    @Get('meta')
    @ApiOperation({
        summary: 'Load Procurement groups, special permissions catalog, and current user access',
    })
    getMeta(@Query('empno') empNo?: string) {
        return this.isPurService.getMeta(empNo);
    }

    @Post('search')
    @ApiOperation({
        summary: 'Search IS-PUR requests with form, flow, group, and special permissions',
    })
    search(@Body() dto: SearchIsPurDto) {
        return this.isPurService.search(dto);
    }

    @Post('create')
    @ApiOperation({ summary: 'Create IS-PUR Procurement registration request' })
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    create(@Req() req: Request, @Body() dto: CreateIsPurDto) {
        const ip = getClientIP(req);
        return this.isPurService.create(ip, dto);
    }

    @Post('update')
    @ApiOperation({ summary: 'Update IS-PUR draft request and optionally submit to Webflow' })
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    update(@Req() req: Request, @Body() dto: CreateIsPurDto) {
        const ip = getClientIP(req);
        return this.isPurService.update(ip, dto);
    }

    @Post('approve-provision')
    @ApiOperation({
        summary:
            'Approve step CEXTDATA = 01, provision group & special permissions in IT Admin, and email user',
    })
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    approveAndProvision(@Req() req: Request, @Body() dto: ApproveProvisionIsPurDto) {
        const ip = getClientIP(req);
        return this.isPurService.approveAndProvision(ip, dto);
    }
}
