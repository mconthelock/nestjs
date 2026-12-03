import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { FireCsFormResultService } from './fire-cs-form-result.service';
import { FireCsFormResultKeyDto } from './dto/fire-checksheet-key.dto';
import { CreateFireCsFormResultDto } from './dto/create-fire-cs-form-result.dto';
import { UpdateFireCsFormResultDto } from './dto/update-fire-cs-form-result.dto';
import { SearchFireCsFormResultDto } from './dto/search-fire-cs-form-result.dto';

@Controller('fire_checksheet/form-results')
export class FireCsFormResultController {
    constructor(private readonly service: FireCsFormResultService) {}

    @Get()
    search(@Query() query: SearchFireCsFormResultDto) {
        return this.service.search(query);
    }

    @Get(':NFRMNO/:VORGNO/:CYEAR/:CYEAR2/:NRUNNO/:DID/:ITEM_ID')
    findOne(@Param() key: FireCsFormResultKeyDto) {
        return this.service.findOne(key);
    }

    @Post()
    create(@Body() dto: CreateFireCsFormResultDto) {
        return this.service.create(dto);
    }

    @Patch(':NFRMNO/:VORGNO/:CYEAR/:CYEAR2/:NRUNNO/:DID/:ITEM_ID')
    update(@Param() key: FireCsFormResultKeyDto, @Body() dto: UpdateFireCsFormResultDto) {
        return this.service.update(key, dto);
    }

    @Delete(':NFRMNO/:VORGNO/:CYEAR/:CYEAR2/:NRUNNO/:DID/:ITEM_ID')
    remove(@Param() key: FireCsFormResultKeyDto) {
        return this.service.remove(key);
    }
}
