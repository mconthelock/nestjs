import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { FireCsColumnMapMstService } from './fire-cs-column-map-mst.service';
import { FireCsColumnMapMstKeyDto } from './dto/fire-checksheet-key.dto';
import { CreateFireCsColumnMapMstDto } from './dto/create-fire-cs-column-map-mst.dto';
import { UpdateFireCsColumnMapMstDto } from './dto/update-fire-cs-column-map-mst.dto';
import { SearchFireCsColumnMapMstDto } from './dto/search-fire-cs-column-map-mst.dto';

@Controller('fire_checksheet/column-maps')
export class FireCsColumnMapMstController {
    constructor(private readonly service: FireCsColumnMapMstService) {}

    @Get()
    search(@Query() query: SearchFireCsColumnMapMstDto) {
        return this.service.search(query);
    }

    @Get(':TYPE_ID/:EXCEL_COLUMN')
    findOne(@Param() key: FireCsColumnMapMstKeyDto) {
        return this.service.findOne(key);
    }

    @Post()
    create(@Body() dto: CreateFireCsColumnMapMstDto) {
        return this.service.create(dto);
    }

    @Patch(':TYPE_ID/:EXCEL_COLUMN')
    update(@Param() key: FireCsColumnMapMstKeyDto, @Body() dto: UpdateFireCsColumnMapMstDto) {
        return this.service.update(key, dto);
    }

    @Delete(':TYPE_ID/:EXCEL_COLUMN')
    remove(@Param() key: FireCsColumnMapMstKeyDto) {
        return this.service.remove(key);
    }
}
