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
import { UseTransaction } from 'src/common/decorator/transaction.decorator';
import { PurchaserMapService } from './purchaser-map.service';
import { CreatePurchaserMapDto } from './dto/create-purchaser-map.dto';
import { UpdatePurchaserMapDto } from './dto/update-purchaser-map.dto';
import { QueryPurchaserMapDto } from './dto/query-purchaser-map.dto';

@Controller('purchase-requisitions/purchaser-map')
export class PurchaserMapController {
    constructor(private readonly service: PurchaserMapService) {}

    @Get()
    findAll(@Query() query: QueryPurchaserMapDto) {
        return this.service.findAll(query);
    }

    @Get(':id')
    findOne(@Param('id', ParseIntPipe) id: number) {
        return this.service.findOne(id);
    }

    @Post()
    @UseTransaction('mitsuConnection')
    create(@Body() dto: CreatePurchaserMapDto) {
        return this.service.create(dto);
    }

    @Patch(':id')
    @UseTransaction('mitsuConnection')
    update(
        @Param('id', ParseIntPipe) id: number,
        @Body() dto: UpdatePurchaserMapDto,
    ) {
        return this.service.update(id, dto);
    }

    @Delete(':id')
    @UseTransaction('mitsuConnection')
    remove(@Param('id', ParseIntPipe) id: number) {
        return this.service.remove(id);
    }
}
