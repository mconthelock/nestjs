import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { FireCsFormHeadService, FireCsUploadInput } from './fire-cs-form-head.service';
import { FireCsFormHeadKeyDto } from './dto/fire-checksheet-key.dto';
import { CreateFireCsFormHeadDto } from './dto/create-fire-cs-form-head.dto';
import { UpdateFireCsFormHeadDto } from './dto/update-fire-cs-form-head.dto';
import { SearchFireCsFormHeadDto } from './dto/search-fire-cs-form-head.dto';

@Controller('fire_checksheet/form-heads')
export class FireCsFormHeadController {
    constructor(private readonly service: FireCsFormHeadService) {}

    @Get()
    search(@Query() query: SearchFireCsFormHeadDto) {
        return this.service.search(query);
    }

    @Get(':NFRMNO/:VORGNO/:CYEAR/:CYEAR2/:NRUNNO')
    findOne(@Param() key: FireCsFormHeadKeyDto) {
        return this.service.findOne(key);
    }

    @Post('upload')
    upload(@Body() input: FireCsUploadInput) {
        return this.service.upload(input);
    }

    @Post()
    create(@Body() dto: CreateFireCsFormHeadDto) {
        return this.service.create(dto);
    }

    @Patch(':NFRMNO/:VORGNO/:CYEAR/:CYEAR2/:NRUNNO')
    update(@Param() key: FireCsFormHeadKeyDto, @Body() dto: UpdateFireCsFormHeadDto) {
        return this.service.update(key, dto);
    }

    @Delete(':NFRMNO/:VORGNO/:CYEAR/:CYEAR2/:NRUNNO')
    remove(@Param() key: FireCsFormHeadKeyDto) {
        return this.service.remove(key);
    }
}
