import { Controller, Get, Post, Body, Patch, Param, Delete, Req } from '@nestjs/common';
import { IeMdwService } from './ie-mdw.service';
import { CreateIeMdwDto } from './dto/create-ie-mdw.dto';
import { UpdateIeMdwDto } from './dto/update-ie-mdw.dto';
import { ApproveIemdwDto } from './dto/approve-ie-mdw.dto';
import { UseTransaction, UseForceTransaction } from 'src/common/decorator/transaction.decorator';
import { getClientIP } from 'src/common/utils/ip.utils';
import { Request } from 'express';

@Controller('ieform/ie-mdw')
export class IeMdwController {
    constructor(private readonly ieMdwService: IeMdwService) {}

    @Post()
    create(@Body() createIeMdwDto: CreateIeMdwDto) {
        return this.ieMdwService.create(createIeMdwDto);
    }

    @Patch('approve')
    @UseTransaction('mitsuConnection')
    @UseForceTransaction()
    approve(
        @Body() dto: ApproveIemdwDto, // หรือ RequestPurevaFormDto
        @Req() req: Request,
    ) {
        const ip = getClientIP(req);
        return this.ieMdwService.approve(dto, ip);
    }

    @Get()
    findAll() {
        return this.ieMdwService.findAll();
    }

    @Get(':id')
    findOne(@Param('id') id: string) {
        return this.ieMdwService.findOne(+id);
    }

    @Patch(':id')
    update(@Param('id') id: string, @Body() updateIeMdwDto: UpdateIeMdwDto) {
        return this.ieMdwService.update(+id, updateIeMdwDto);
    }

    @Delete(':id')
    remove(@Param('id') id: string) {
        return this.ieMdwService.remove(+id);
    }
}
