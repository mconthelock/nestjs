import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { FireCsFormDetailService } from './fire-cs-form-detail.service';
import { FireCsFormDetailKeyDto } from './dto/fire-checksheet-key.dto';
import { CreateFireCsFormDetailDto } from './dto/create-fire-cs-form-detail.dto';
import { UpdateFireCsFormDetailDto } from './dto/update-fire-cs-form-detail.dto';
import { SearchFireCsFormDetailDto } from './dto/search-fire-cs-form-detail.dto';

@Controller('fire_checksheet/form-details')
export class FireCsFormDetailController {
    constructor(private readonly service: FireCsFormDetailService) {}

    @Get()
    search(@Query() query: SearchFireCsFormDetailDto) {
        return this.service.search(query);
    }

    @Get(':NFRMNO/:VORGNO/:CYEAR/:CYEAR2/:NRUNNO/:DID')
    findOne(@Param() key: FireCsFormDetailKeyDto) {
        return this.service.findOne(key);
    }

    @Post()
    create(@Body() dto: CreateFireCsFormDetailDto) {
        return this.service.create(dto);
    }

    @Patch(':NFRMNO/:VORGNO/:CYEAR/:CYEAR2/:NRUNNO/:DID')
    update(@Param() key: FireCsFormDetailKeyDto, @Body() dto: UpdateFireCsFormDetailDto) {
        return this.service.update(key, dto);
    }

    @Delete(':NFRMNO/:VORGNO/:CYEAR/:CYEAR2/:NRUNNO/:DID')
    remove(@Param() key: FireCsFormDetailKeyDto) {
        return this.service.remove(key);
    }
}
