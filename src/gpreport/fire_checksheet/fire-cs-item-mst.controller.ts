import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { FireCsItemMstService } from './fire-cs-item-mst.service';
import { FireCsItemMstKeyDto } from './dto/fire-checksheet-key.dto';
import { CreateFireCsItemMstDto } from './dto/create-fire-cs-item-mst.dto';
import { UpdateFireCsItemMstDto } from './dto/update-fire-cs-item-mst.dto';
import { SearchFireCsItemMstDto } from './dto/search-fire-cs-item-mst.dto';

@Controller('fire_checksheet/items')
export class FireCsItemMstController {
    constructor(private readonly service: FireCsItemMstService) {}

    @Get()
    search(@Query() query: SearchFireCsItemMstDto) {
        return this.service.search(query);
    }

    @Get(':ITEM_ID/:TYPE_ID')
    findOne(@Param() key: FireCsItemMstKeyDto) {
        return this.service.findOne(key);
    }

    @Post()
    create(@Body() dto: CreateFireCsItemMstDto) {
        return this.service.create(dto);
    }

    @Patch(':ITEM_ID/:TYPE_ID')
    update(@Param() key: FireCsItemMstKeyDto, @Body() dto: UpdateFireCsItemMstDto) {
        return this.service.update(key, dto);
    }

    @Delete(':ITEM_ID/:TYPE_ID')
    remove(@Param() key: FireCsItemMstKeyDto) {
        return this.service.remove(key);
    }
}
