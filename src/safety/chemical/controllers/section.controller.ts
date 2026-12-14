import { Body, Controller, Patch, Post, UseInterceptors } from '@nestjs/common';
import { AnyFilesInterceptor } from '@nestjs/platform-express';
import { UpdateChemicalSectionDto } from '../dto/update-chemical-section.dto';
import { SectionService } from '../services/section.service';
import { FindOneSectionDto, FindSectionDto } from '../dto/section.dto';

@Controller('safety/chemical-section')
export class SectionController {
    constructor(private readonly service: SectionService) {}

    @Patch('update')
    @UseInterceptors(AnyFilesInterceptor())
    async update(@Body() dto: UpdateChemicalSectionDto) {
        return await this.service.update(dto);
    }

    @Post('findOne')
    async findOne(@Body() dto: FindOneSectionDto) {
        return await this.service.findOne(dto);
    }

    @Post('find')
    async find(@Body() dto: FindSectionDto) {
        return await this.service.find(dto);
    }

    @Post('find/active')
    async findActive(@Body() dto: FindSectionDto) {
        return await this.service.find(dto, true);
    }

    @Post('find/inactive')
    async findInactive(@Body() dto: FindSectionDto) {
        return await this.service.find(dto, false);
    }

}
