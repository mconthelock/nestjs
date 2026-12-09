import {
    Body,
    Controller,
    Delete,
    Get,
    HttpCode,
    HttpStatus,
    Param,
    ParseIntPipe,
    Post,
    Put,
    Req,
} from '@nestjs/common';

import { CreatePositionConfigDto } from './dto/create-position-config.dto';
import { UpdatePositionConfigDto } from './dto/update-position-config.dto';
import { PositionConfigsService } from './position-configs.service';

@Controller('voice/position-configs')
export class PositionConfigsController {
    constructor(
        private readonly positionConfigsService: PositionConfigsService,
    ) {}

    @Get()
    findAll() {
        return this.positionConfigsService.findAll();
    }

    @Post()
    @HttpCode(HttpStatus.CREATED)
    create(@Body() dto: CreatePositionConfigDto, @Req() req?: any) {
        return this.positionConfigsService.create(dto, this.extractActor(req));
    }

    @Put(':id')
    update(
        @Param('id', ParseIntPipe) id: number,
        @Body() dto: UpdatePositionConfigDto,
        @Req() req?: any,
    ) {
        return this.positionConfigsService.update(
            id,
            dto,
            this.extractActor(req),
        );
    }

    @Delete(':id')
    remove(@Param('id', ParseIntPipe) id: number) {
        return this.positionConfigsService.remove(id);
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
