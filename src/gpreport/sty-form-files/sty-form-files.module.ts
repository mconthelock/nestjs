import { Module } from '@nestjs/common';
import { StyFormFilesService } from './sty-form-files.service';
import { StyFormFilesRepository } from './sty-form-files.repository';
import { STY_FORM_FILES } from 'src/common/Entities/gpreport/table/STY_FORM_FILES.entity';
import { TypeOrmModule } from '@nestjs/typeorm';

@Module({
    imports: [TypeOrmModule.forFeature([STY_FORM_FILES], 'mitsuConnection')],
    providers: [StyFormFilesService, StyFormFilesRepository],
    exports: [StyFormFilesService, StyFormFilesRepository],
})
export class StyFormFilesModule {}
