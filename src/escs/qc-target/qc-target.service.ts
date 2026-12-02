import { Injectable } from '@nestjs/common';
import { SaveQcTargetDto } from './dto/save-qc-target.dto';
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
}
