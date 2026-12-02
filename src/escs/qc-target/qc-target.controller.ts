import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { QcTargetService } from './qc-target.service';
import { SaveQcTargetDto } from './dto/save-qc-target.dto';

@Controller('qc-target')
export class QcTargetController {
  constructor(private readonly qcTargetService: QcTargetService) {}

  @Get('master')
  getMaster() {
    return this.qcTargetService.getMaster();
  }

  @Post('save-master')
  saveMaster(@Body() dto: SaveQcTargetDto) {
    return this.qcTargetService.saveMaster(dto);
  }

  //Delete master
  @Delete('delete-master/:id')
  deleteMaster(@Param('id') id: number) {
    return this.qcTargetService.deleteMaster(id);
  }
  
  @Get('pin-layout')
  getPinLayout() {
    return this.qcTargetService.getPinLayout();
  }
}
