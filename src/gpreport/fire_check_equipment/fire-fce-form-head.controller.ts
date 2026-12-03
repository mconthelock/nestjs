import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { FireFceHeadKeyDto } from './dto/fire-fce-key.dto';
import { CreateFireFceFormHeadDto, UpdateFireFceFormHeadDto, SearchFireFceFormHeadDto } from './dto/fire-fce-form-head.dto';
import { FireFceFormHeadService } from './fire-fce-form-head.service';

@Controller('fire_check_equipment/form-heads')
export class FireFceFormHeadController {
    constructor(private readonly service: FireFceFormHeadService) {}

    @Get()
    search(@Query() input: SearchFireFceFormHeadDto) {
        return this.service.search(input);
    }

    @Get(':NFRMNO/:VORGNO/:CYEAR/:CYEAR2/:NRUNNO')
    findOne(@Param() key: FireFceHeadKeyDto) {
        return this.service.findOne(key);
    }

    @Post()
    create(@Body() body: CreateFireFceFormHeadDto) {
        return this.service.create(body);
    }

    @Patch(':NFRMNO/:VORGNO/:CYEAR/:CYEAR2/:NRUNNO')
    update(@Param() key: FireFceHeadKeyDto, @Body() body: UpdateFireFceFormHeadDto) {
        return this.service.update(key, body);
    }

    @Delete(':NFRMNO/:VORGNO/:CYEAR/:CYEAR2/:NRUNNO')
    remove(@Param() key: FireFceHeadKeyDto) {
        return this.service.remove(key);
    }
}
