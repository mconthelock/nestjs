import {
    Body, Controller, Delete, Get, Param, Patch, Post, UsePipes, ValidationPipe,
} from '@nestjs/common';
import {
    CreatePilineMaterialDto,
    PilineMaterialKeyDto,
    UpdatePilineMaterialDto,
} from './PILINE_MATERIAL_MST.dto';
import { PilineMaterialMstService } from './PILINE_MATERIAL_MST.service';

@Controller('workload/piline_material_mst')
@UsePipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }))
export class PilineMaterialMstController {
    constructor(private readonly service: PilineMaterialMstService) {}

    @Get()
    findAll() {
        return this.service.findAll();
    }

    @Post()
    create(@Body() dto: CreatePilineMaterialDto) {
        return this.service.create(dto);
    }

    @Patch(':MAT_CODE')
    update(@Param() key: PilineMaterialKeyDto, @Body() dto: UpdatePilineMaterialDto) {
        return this.service.update(key, dto);
    }

    @Delete(':MAT_CODE')
    remove(@Param() key: PilineMaterialKeyDto) {
        return this.service.remove(key);
    }
}
