import {
    Body,
    Controller,
    Get,
    Param,
    ParseIntPipe,
    Patch,
    Post,
    Query,
    Req,
} from '@nestjs/common';
import { Request } from 'express';
import {
    UseForceTransaction,
    UseTransaction,
} from 'src/common/decorator/transaction.decorator';
import { getClientIP } from 'src/common/utils/ip.utils';
import { PurchaseRequisitionsService } from './purchase-requisitions.service';
import { CreatePurchaseRequisitionDto } from './dto/create-purchase-requisition.dto';
import { UpdatePurchaseRequisitionDto } from './dto/update-purchase-requisition.dto';
import { QueryPurchaseRequisitionDto } from './dto/query-purchase-requisition.dto';
import {
    ByFormQueryDto,
    CancelPrDto,
    PreviewApprovalDto,
    RecreatePrDto,
    ResubmitPrDto,
    SubmitPrDto,
} from './dto/pr-action.dto';

@Controller('purchase-requisitions')
export class PurchaseRequisitionsController {
    constructor(private readonly service: PurchaseRequisitionsService) {}

    @Get()
    findAll(@Query() query: QueryPurchaseRequisitionDto) {
        return this.service.findAll(query);
    }

    @Get('by-form')
    findByForm(@Query() query: ByFormQueryDto) {
        return this.service.findByForm(query);
    }

    @Post('preview-approval')
    previewApproval(@Body() dto: PreviewApprovalDto) {
        return this.service.previewApproval(dto);
    }

    @Get(':id')
    findOne(
        @Param('id', ParseIntPipe) id: number,
        @Query('empno') empno?: string,
    ) {
        return this.service.findOne(id, empno);
    }

    @Post()
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    create(@Body() dto: CreatePurchaseRequisitionDto) {
        return this.service.create(dto);
    }

    @Patch(':id')
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    update(
        @Param('id', ParseIntPipe) id: number,
        @Body() dto: UpdatePurchaseRequisitionDto,
    ) {
        return this.service.update(id, dto);
    }

    @Post(':id/submit')
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    submit(
        @Param('id', ParseIntPipe) id: number,
        @Body() dto: SubmitPrDto,
        @Req() req: Request,
    ) {
        return this.service.submit(id, dto, getClientIP(req));
    }

    @Post(':id/resubmit')
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    resubmit(
        @Param('id', ParseIntPipe) id: number,
        @Body() dto: ResubmitPrDto,
        @Req() req: Request,
    ) {
        return this.service.resubmit(id, dto, getClientIP(req));
    }

    @Post(':id/cancel')
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    cancel(
        @Param('id', ParseIntPipe) id: number,
        @Body() dto: CancelPrDto,
    ) {
        return this.service.cancel(id, dto);
    }

    @Post(':id/recreate')
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    recreate(
        @Param('id', ParseIntPipe) id: number,
        @Body() dto: RecreatePrDto,
    ) {
        return this.service.recreate(id, dto);
    }
}
