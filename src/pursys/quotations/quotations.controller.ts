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
} from '@nestjs/common';
import {
    UseForceTransaction,
    UseTransaction,
} from 'src/common/decorator/transaction.decorator';
import { QuotationsService } from './quotations.service';
import { CreateQuotationDto } from './dto/create-quotation.dto';
import { UpdateQuotationDto } from './dto/update-quotation.dto';
import { ApproveQuotationDto } from './dto/approve-quotation.dto';
import { RejectQuotationDto } from './dto/reject-quotation.dto';
import { QuotationQueryDto } from './dto/quotation-query.dto';

@Controller('pursys/quotations')
export class QuotationsController {
    constructor(private readonly quotationsService: QuotationsService) {}

    @Get()
    findAll(@Query() query: QuotationQueryDto) {
        return this.quotationsService.findAll(query);
    }

    @Get(':id')
    findOne(@Param('id', ParseIntPipe) id: number) {
        return this.quotationsService.findOne(id);
    }

    @Post()
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    create(@Body() dto: CreateQuotationDto) {
        return this.quotationsService.create(dto);
    }

    @Patch(':id')
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateQuotationDto) {
        return this.quotationsService.update(id, dto);
    }

    @Delete(':id')
    @UseTransaction('mitsuConnection')
    remove(@Param('id', ParseIntPipe) id: number) {
        return this.quotationsService.remove(id);
    }

    @Post(':id/submit')
    @UseTransaction('mitsuConnection')
    submit(@Param('id', ParseIntPipe) id: number) {
        return this.quotationsService.submit(id);
    }

    @Post(':id/approve')
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    approve(@Param('id', ParseIntPipe) id: number, @Body() dto: ApproveQuotationDto) {
        return this.quotationsService.approve(id, dto);
    }

    @Post(':id/reject')
    @UseTransaction('mitsuConnection')
    reject(@Param('id', ParseIntPipe) id: number, @Body() dto: RejectQuotationDto) {
        return this.quotationsService.reject(id, dto);
    }
}
