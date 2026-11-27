import { Module } from '@nestjs/common';
import { QcTargetService } from './qc-target.service';
import { QcTargetController } from './qc-target.controller';
import { QcTargetRepository } from './qc-target.repository';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LOSS_TARGET_MASTER } from 'src/common/Entities/escs/table/LOSS_TARGET_MASTER.entity';

@Module({
  imports: [TypeOrmModule.forFeature([LOSS_TARGET_MASTER], 'mitsuConnection')],
  controllers: [QcTargetController],
  providers: [QcTargetService, QcTargetRepository],
})
export class QcTargetModule {}
