import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { FireFceDetailKeyDto } from './dto/fire-fce-key.dto';
import { CreateFireFceCabinetDetailDto, UpdateFireFceCabinetDetailDto, SearchFireFceCabinetDetailDto } from './dto/fire-fce-cabinet-detail.dto';
import { FireFceCabinetDetailService } from './fire-fce-cabinet-detail.service';

@Controller('fire_check_equipment/cabinet-details')
export class FireFceCabinetDetailController {
    constructor(private readonly service: FireFceCabinetDetailService) {}

    @Get()
    search(@Query() input: SearchFireFceCabinetDetailDto) {
        return this.service.search(input);
    }

    @Get(':NFRMNO/:VORGNO/:CYEAR/:CYEAR2/:NRUNNO/:DID')
    findOne(@Param() key: FireFceDetailKeyDto) {
        return this.service.findOne(key);
    }

    @Post()
    create(@Body() body: CreateFireFceCabinetDetailDto) {
        return this.service.create(body);
    }

    @Patch(':NFRMNO/:VORGNO/:CYEAR/:CYEAR2/:NRUNNO/:DID')
    update(@Param() key: FireFceDetailKeyDto, @Body() body: UpdateFireFceCabinetDetailDto) {
        return this.service.update(key, body);
    }

    @Delete(':NFRMNO/:VORGNO/:CYEAR/:CYEAR2/:NRUNNO/:DID')
    remove(@Param() key: FireFceDetailKeyDto) {
        return this.service.remove(key);
    }
}
