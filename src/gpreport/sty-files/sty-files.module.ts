import { Module } from '@nestjs/common';
import { StyFilesService } from './sty-files.service';
import { StyFilesController } from './sty-files.controller';
import { StyFilesRepository } from './sty-files.repository';
import { StyTypeModule } from '../sty-type/sty-type.module';
import { TypeOrmModule } from '@nestjs/typeorm';
import { STY_FILES } from 'src/common/Entities/gpreport/table/STY_FILES.entity';

@Module({
    imports: [
        TypeOrmModule.forFeature([STY_FILES], 'mitsuConnection'),
        StyTypeModule,
    ],
    controllers: [StyFilesController],
    providers: [StyFilesService, StyFilesRepository],
    exports: [StyFilesService],
})
export class StyFilesModule {}
