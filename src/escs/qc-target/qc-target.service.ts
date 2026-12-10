import { Injectable } from '@nestjs/common';
import { SaveQcTargetDto } from './dto/save-qc-target.dto';
import { GetRejectNoDto } from './dto/get-reject-no.dto';
import { GetRejectDetailDto } from './dto/get-reject-detail.dto';
import { GetDailyDetailDto } from './dto/get-daily-detail.dto';
import { SavePinLayoutDto } from './dto/save-pin-layout.dto';
import { QcTargetRepository } from './qc-target.repository';

@Injectable()
export class QcTargetService {
  constructor(private readonly qcTargetRepository: QcTargetRepository) {}

  getMaster() {
    return this.qcTargetRepository.find();
  }

  saveMaster(dto: SaveQcTargetDto) {
    return this.qcTargetRepository.save(dto);
  }

  deleteMaster(id: number) {
    return this.qcTargetRepository.delete(id);
  }
  
  getPinLayout() {
    return this.qcTargetRepository.getPinLayout();
  }

  savePinLayout(dto: SavePinLayoutDto) {
    return this.qcTargetRepository.savePinLayout(dto);
  }

  deletePinLayout(name: string) {
    return this.qcTargetRepository.deletePinLayout(name);
  }

  getRejectNo(dto: GetRejectNoDto) {
    return this.qcTargetRepository.getRejectNo(dto);
  }

  getRejectDetail(dto: GetRejectDetailDto) {
    return this.qcTargetRepository.getRejectDetail(dto);
  }

  getDailyDetail(dto: GetDailyDetailDto) {
    return this.qcTargetRepository.getDailyDetail(dto);
  }

  getDailyNo(dto: GetRejectNoDto) {
    return this.qcTargetRepository.getDailyNo(dto);
  }
}
