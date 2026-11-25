import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { IeMdwService } from './ie-mdw.service';
import { CreateIeMdwDto } from './dto/create-ie-mdw.dto';
import { UpdateIeMdwDto } from './dto/update-ie-mdw.dto';

@Controller('ie-mdw')
export class IeMdwController {
  constructor(private readonly ieMdwService: IeMdwService) {}

  @Post()
  create(@Body() createIeMdwDto: CreateIeMdwDto) {
    return this.ieMdwService.create(createIeMdwDto);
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
