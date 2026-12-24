import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PROGRAM_MST } from 'src/common/Entities/docinv/table/PROGRAM_MST.entity';
import { PROGRAM_MODULE } from 'src/common/Entities/docinv/table/PROGRAM_MODULE.entity';
import { PROGRAM_MODULE_REV } from 'src/common/Entities/docinv/table/PROGRAM_MODULE_REV.entity';
import { FORM } from 'src/common/Entities/webform/table/FORM.entity';
import { ProgramController } from './program.controller';
import { ProgramRepository } from './program.repository';
import { ProgramService } from './program.service';

@Module({
    imports: [
        TypeOrmModule.forFeature(
            [PROGRAM_MST, PROGRAM_MODULE, PROGRAM_MODULE_REV, FORM],
            'mitsuConnection',
        ),
    ],
    controllers: [ProgramController],
    providers: [ProgramRepository, ProgramService],
    exports: [ProgramService, ProgramRepository],
})
export class ProgramModule {}
