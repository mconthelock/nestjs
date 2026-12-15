import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { FireFceDetailKeyDto } from './dto/fire-fce-key.dto';
import { CreateFireFceFdcDetailDto, UpdateFireFceFdcDetailDto, SearchFireFceFdcDetailDto } from './dto/fire-fce-fdc-detail.dto';
import { FireFceFdcDetailService } from './fire-fce-fdc-detail.service';

@Controller('fire_check_equipment/fdc-details')
export class FireFceFdcDetailController {
    constructor(private readonly service: FireFceFdcDetailService) {}

    @Get()
    search(@Query() input: SearchFireFceFdcDetailDto) {
        return this.service.search(input);
    }

    @Get(':NFRMNO/:VORGNO/:CYEAR/:CYEAR2/:NRUNNO/:DID')
    findOne(@Param() key: FireFceDetailKeyDto) {
        return this.service.findOne(key);
    }

    @Post()
    create(@Body() body: CreateFireFceFdcDetailDto) {
        return this.service.create(body);
    }

    @Patch(':NFRMNO/:VORGNO/:CYEAR/:CYEAR2/:NRUNNO/:DID')
    update(@Param() key: FireFceDetailKeyDto, @Body() body: UpdateFireFceFdcDetailDto) {
        return this.service.update(key, body);
    }

    @Delete(':NFRMNO/:VORGNO/:CYEAR/:CYEAR2/:NRUNNO/:DID')
    remove(@Param() key: FireFceDetailKeyDto) {
        return this.service.remove(key);
    }
}
