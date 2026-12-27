import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ROUTINE_TASK } from 'src/common/Entities/docinv/table/ROUTINE_TASK.entity';
import { ROUTINE_LOG } from 'src/common/Entities/docinv/table/ROUTINE_LOG.entity';
import { RoutineWorkController } from './routine-work.controller';
import { RoutineWorkRepository } from './routine-work.repository';
import { RoutineWorkService } from './routine-work.service';

@Module({
    imports: [
        TypeOrmModule.forFeature([ROUTINE_TASK, ROUTINE_LOG], 'mitsuConnection'),
    ],
    controllers: [RoutineWorkController],
    providers: [RoutineWorkRepository, RoutineWorkService],
    exports: [RoutineWorkService, RoutineWorkRepository],
})
export class RoutineWorkModule {}
