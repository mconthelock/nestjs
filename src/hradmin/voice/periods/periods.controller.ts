import {
    Body,
    Controller,
    Delete,
    Get,
    HttpCode,
    HttpStatus,
    Param,
    ParseIntPipe,
    Patch,
    Post,
    Put,
    Query,
    Req,
} from '@nestjs/common';

import { CreatePeriodDto } from './dto/create-period.dto';
import { UpdatePeriodDto } from './dto/update-period.dto';
import { UpdatePeriodStatusDto } from './dto/update-period-status.dto';
import { PeriodsService } from './periods.service';

@Controller('voice/periods')
export class PeriodsController {
    constructor(private readonly periodsService: PeriodsService) {}

    @Get()
    findAll(
        @Query('year') year?: string,
        @Query('evaluation_type') evaluationType?: string,
        @Query('status') status?: string,
    ) {
        return this.periodsService.findAll({
            year: year !== undefined && year !== '' ? Number(year) : undefined,
            evaluationType,
            status,
        });
    }

    @Post()
    @HttpCode(HttpStatus.CREATED)
    create(@Body() dto: CreatePeriodDto, @Req() req?: any) {
        return this.periodsService.create(dto, this.extractActor(req));
    }

    @Put(':id')
    update(
        @Param('id', ParseIntPipe) id: number,
        @Body() dto: UpdatePeriodDto,
        @Req() req?: any,
    ) {
        return this.periodsService.update(id, dto, this.extractActor(req));
    }

    @Patch(':id/status')
    updateStatus(
        @Param('id', ParseIntPipe) id: number,
        @Body() dto: UpdatePeriodStatusDto,
        @Req() req?: any,
    ) {
        return this.periodsService.updateStatus(
            id,
            dto,
            this.extractActor(req),
        );
    }

    @Delete(':id')
    remove(@Param('id', ParseIntPipe) id: number) {
        return this.periodsService.remove(id);
    }

    @Post(':id/duplicate')
    @HttpCode(HttpStatus.CREATED)
    duplicate(@Param('id', ParseIntPipe) id: number, @Req() req?: any) {
        return this.periodsService.duplicate(id, this.extractActor(req));
    }

    private extractActor(req?: any): string | undefined {
        const user = req?.user;
        return (
            user?.SEMPNO ||
            user?.empno ||
            user?.username ||
            user?.id ||
            (typeof req?.headers?.['x-user-id'] === 'string'
                ? req.headers['x-user-id']
                : undefined)
        );
    }
}
