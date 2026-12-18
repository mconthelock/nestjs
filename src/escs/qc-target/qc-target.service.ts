import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { SaveQcTargetDto } from './dto/save-qc-target.dto';
import { GetRejectNoDto } from './dto/get-reject-no.dto';
import { GetRejectDetailDto } from './dto/get-reject-detail.dto';
import { GetDailyDetailDto } from './dto/get-daily-detail.dto';
import { SavePinLayoutDto } from './dto/save-pin-layout.dto';
import { QcTargetRepository } from './qc-target.repository';

@Injectable()
export class QcTargetService {
  constructor(private readonly qcTargetRepository: QcTargetRepository) {}

  getMaster(fyear?: number) {
    return this.qcTargetRepository.find(fyear);
  }

  async saveMaster(dto: SaveQcTargetDto) {
    if (!Number.isInteger(dto.FYEAR) || dto.FYEAR < 2000 || dto.FYEAR > 2100) {
      throw new BadRequestException('FYEAR is required and must be a valid year');
    }
    const duplicate = await this.qcTargetRepository.findBySsecAndYear(dto.SSEC, dto.FYEAR, dto.ID);
    if (duplicate) {
      throw new ConflictException(`SSEC ${dto.SSEC} already has a target for FYEAR ${dto.FYEAR}`);
    }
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

  getRejectList(dto: GetRejectNoDto) {
    return this.qcTargetRepository.getRejectList(dto);
  }

  getRejectDetail(dto: GetRejectDetailDto) {
    return this.qcTargetRepository.getRejectDetail(dto);
  }

  getDailyList(dto: GetRejectNoDto) {
    return this.qcTargetRepository.getDailyList(dto);
  }

  getTroubleList(dto: GetRejectNoDto) {
    return this.qcTargetRepository.getTroubleList(dto);
  }

  getDailyDetail(dto: GetDailyDetailDto) {
    return this.qcTargetRepository.getDailyDetail(dto);
  }

  getDailyNo(dto: GetRejectNoDto) {
    return this.qcTargetRepository.getDailyNo(dto);
  }
}
