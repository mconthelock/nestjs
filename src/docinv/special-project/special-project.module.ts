import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SPECIAL_PROJECT } from 'src/common/Entities/docinv/table/SPECIAL_PROJECT.entity';
import { SPECIAL_PROJECT_TASK } from 'src/common/Entities/docinv/table/SPECIAL_PROJECT_TASK.entity';
import { SPECIAL_PROJECT_LOG } from 'src/common/Entities/docinv/table/SPECIAL_PROJECT_LOG.entity';
import { SPECIAL_PROJECT_PIC } from 'src/common/Entities/docinv/table/SPECIAL_PROJECT_PIC.entity';
import { SPECIAL_PROJECT_TASK_ITEM } from 'src/common/Entities/docinv/table/SPECIAL_PROJECT_TASK_ITEM.entity';
import { SpecialProjectController } from './special-project.controller';
import { SpecialProjectRepository } from './special-project.repository';
import { SpecialProjectService } from './special-project.service';

@Module({
    imports: [
        TypeOrmModule.forFeature(
            [
                SPECIAL_PROJECT,
                SPECIAL_PROJECT_TASK,
                SPECIAL_PROJECT_LOG,
                SPECIAL_PROJECT_PIC,
                SPECIAL_PROJECT_TASK_ITEM,
            ],
            'mitsuConnection',
        ),
    ],
    controllers: [SpecialProjectController],
    providers: [SpecialProjectRepository, SpecialProjectService],
    exports: [SpecialProjectService, SpecialProjectRepository],
})
export class SpecialProjectModule {}
