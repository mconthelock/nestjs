import { Controller, Get, Query, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { IemdwFormService } from './iemdw_form.service';
import { CreateIemdwFormDto } from './dto/create-iemdw_form.dto';
import { UpdateIemdwFormDto } from './dto/update-iemdw_form.dto';
import { FormDto } from 'src/webform/form/dto/form.dto';

@Controller('ieform/iemdw-form')
export class IemdwFormController {
    constructor(private readonly iemdwFormService: IemdwFormService) {}

    @Post()
    create(@Body() createIemdwFormDto: CreateIemdwFormDto) {
        return this.iemdwFormService.create(createIemdwFormDto);
    }

    @Get('summon-report')
    async getSummonReport(@Query('mon') mon: string) {
        // เรียกใช้ Service ที่คุณเพิ่งเขียน
        const result = await this.iemdwFormService.searchMDW_SUMMON_REPORT(mon);

        return {
            statusCode: 200,
            message: 'Success',
            data: result,
        };
    }
    @Post('data')
    getData(@Body() dto: FormDto) {
        return this.iemdwFormService.getdata(dto);
    }

    @Post('sr-report')
    async getSrReport(@Body() body: { syear: string; secs: string[] }) {
        return await this.iemdwFormService.searchSR_REPORT(body.syear, body.secs);
    }

    @Post('sr-report/current-prev')
    async searchSR_REPORT_CurrentAndPrev(
        @Body() body: { secs: string[]; syear?: number; smonth?: number },
    ) {
        return await this.iemdwFormService.searchSR_REPORT_CurrentAndPrev(
            body.secs,
            body.syear,
            body.smonth,
        );
    }

    @Post('workday')
    async getWrkDTBYMONTR(@Body() body: { year: string }) {
        return await this.iemdwFormService.getWrkDTBYMONTR(body.year);
    }

    @Get()
    findAll() {
        return this.iemdwFormService.findAll();
    }

    @Get(':id')
    findOne(@Param('id') id: string) {
        return this.iemdwFormService.findOne(+id);
    }

    @Patch(':id')
    update(@Param('id') id: string, @Body() updateIemdwFormDto: UpdateIemdwFormDto) {
        return this.iemdwFormService.update(+id, updateIemdwFormDto);
    }

    @Delete(':id')
    remove(@Param('id') id: string) {
        return this.iemdwFormService.remove(+id);
    }
}
