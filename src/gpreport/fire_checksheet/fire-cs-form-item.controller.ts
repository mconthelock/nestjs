import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { FireCsFormItemService } from './fire-cs-form-item.service';
import { FireCsFormItemKeyDto } from './dto/fire-checksheet-key.dto';
import { CreateFireCsFormItemDto } from './dto/create-fire-cs-form-item.dto';
import { UpdateFireCsFormItemDto } from './dto/update-fire-cs-form-item.dto';
import { SearchFireCsFormItemDto } from './dto/search-fire-cs-form-item.dto';

@Controller('fire_checksheet/form-items')
export class FireCsFormItemController {
    constructor(private readonly service: FireCsFormItemService) {}

    @Get()
    search(@Query() query: SearchFireCsFormItemDto) {
        return this.service.search(query);
    }

    @Get(':NFRMNO/:VORGNO/:CYEAR/:CYEAR2/:NRUNNO/:ITEM_ID')
    findOne(@Param() key: FireCsFormItemKeyDto) {
        return this.service.findOne(key);
    }

    @Post()
    create(@Body() dto: CreateFireCsFormItemDto) {
        return this.service.create(dto);
    }

    @Patch(':NFRMNO/:VORGNO/:CYEAR/:CYEAR2/:NRUNNO/:ITEM_ID')
    update(@Param() key: FireCsFormItemKeyDto, @Body() dto: UpdateFireCsFormItemDto) {
        return this.service.update(key, dto);
    }

    @Delete(':NFRMNO/:VORGNO/:CYEAR/:CYEAR2/:NRUNNO/:ITEM_ID')
    remove(@Param() key: FireCsFormItemKeyDto) {
        return this.service.remove(key);
    }
}
