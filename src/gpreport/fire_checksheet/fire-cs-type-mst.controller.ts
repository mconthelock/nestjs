import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { FireCsTypeMstService } from './fire-cs-type-mst.service';
import { FireCsTypeMstKeyDto } from './dto/fire-checksheet-key.dto';
import { CreateFireCsTypeMstDto } from './dto/create-fire-cs-type-mst.dto';
import { UpdateFireCsTypeMstDto } from './dto/update-fire-cs-type-mst.dto';
import { SearchFireCsTypeMstDto } from './dto/search-fire-cs-type-mst.dto';

@Controller('fire_checksheet/types')
export class FireCsTypeMstController {
    constructor(private readonly service: FireCsTypeMstService) {}

    @Get()
    search(@Query() query: SearchFireCsTypeMstDto) {
        return this.service.search(query);
    }

    @Get(':TYPE_ID')
    findOne(@Param() key: FireCsTypeMstKeyDto) {
        return this.service.findOne(key);
    }

    @Post()
    create(@Body() dto: CreateFireCsTypeMstDto) {
        return this.service.create(dto);
    }

    @Patch(':TYPE_ID')
    update(@Param() key: FireCsTypeMstKeyDto, @Body() dto: UpdateFireCsTypeMstDto) {
        return this.service.update(key, dto);
    }

    @Delete(':TYPE_ID')
    remove(@Param() key: FireCsTypeMstKeyDto) {
        return this.service.remove(key);
    }
}
