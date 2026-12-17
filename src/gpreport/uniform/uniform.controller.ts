import { Controller, Get, Param, Post, Body, Delete, Query, Req } from '@nestjs/common';
import { UniformService } from './uniform.service';
import { UseTransaction } from 'src/common/decorator/transaction.decorator';
import { getClientIP } from 'src/common/utils/ip.utils';
import { Request } from 'express';

import { CreateCalendarDto } from './dto/create-calendar.dto';
import { CreateAnnualDto } from './dto/create-annual.dto';
import { CreateUniformTransactionDto } from './dto/create-transaction.dto';
import { AdjustUniformStockDto } from './dto/adjust-stock.dto';
import { UpdateUniformDto } from './dto/update-uniform.dto';
import { UpdateUniformRightDto } from './dto/update-right.dto';
import { CreateUniformCategoryDto, UpdateUniformCategoryDto } from './dto/category.dto';

@Controller('gpreport/uniform')
export class UniformController {
    constructor(private readonly uniform: UniformService) {}

    //Calendar
    @Get('calendar')
    findCalendar() {
        return this.uniform.findCalendar();
    }

    @Post('calendar')
    upsertCalendar(@Body() data: CreateCalendarDto) {
        return this.uniform.upsertCalendar(data);
    }

    @Delete('calendar/:year')
    deleteCalendar(@Param('year') year: number) {
        return this.uniform.deleteCalendar(year);
    }

    //Product Master
    @Get('master')
    findAll() {
        return this.uniform.findAll();
    }

    @Post('product')
    updateUniform(@Body() data: UpdateUniformDto) {
        return this.uniform.updateUniform(data);
    }

    @Get('category')
    findCategories(@Query('catowner') catowner?: string) {
        return this.uniform.findCategories(catowner);
    }

    @Post('category/create')
    @UseTransaction('mitsuConnection')
    createCategory(@Body() data: CreateUniformCategoryDto) {
        return this.uniform.createCategory(data);
    }

    @Post('category')
    updateCategory(@Body() data: UpdateUniformCategoryDto) {
        return this.uniform.updateCategory(data);
    }

    //Right
    @Get('rights')
    findRights() {
        return this.uniform.findRights();
    }

    @Post('rights')
    updateRights(@Body() data: UpdateUniformRightDto) {
        return this.uniform.updateRights(data);
    }

    @Get('annual/request/:year')
    findRightsByYear(@Param('year') year: number) {
        return this.uniform.findAnnualRequestYear(+year);
    }

    @Get('annual/request/:userId/:year')
    findRightsByUserId(@Param('userId') userId: string, @Param('year') year: number) {
        return this.uniform.findAnnualRequest(userId, +year);
    }

    @Post('annual/request/')
    @UseTransaction('mitsuConnection')
    createRequest(@Body() data: CreateAnnualDto, @Req() req: Request) {
        const ip = getClientIP(req);
        return this.uniform.createAnnualRequest(data, ip);
    }

    @Delete('annual/request/:userId/:year')
    @UseTransaction('mitsuConnection')
    deleteRequest(@Param('userId') userId: string, @Param('year') year: number) {
        return this.uniform.deleteRequest(userId, +year);
    }

    @Delete('annual/request/:userId/:year/paid')
    @UseTransaction('mitsuConnection')
    deletePaidRequest(@Param('userId') userId: string, @Param('year') year: number) {
        return this.uniform.deleteRequestDetail(userId, +year);
    }

    //Transaction
    @Get('transaction')
    findTransactions(@Query('catowner') catowner?: string) {
        return this.uniform.findTransactions(catowner);
    }

    //Transaction (Approve Requisition)
    @Post('transaction')
    @UseTransaction('mitsuConnection')
    createTransaction(@Body() data: CreateUniformTransactionDto) {
        return this.uniform.createTransaction(data);
    }

    //Stock Receive / Adjust
    @Post('stock/adjust')
    @UseTransaction('mitsuConnection')
    adjustStock(@Body() data: AdjustUniformStockDto) {
        return this.uniform.adjustStock(data);
    }
}
