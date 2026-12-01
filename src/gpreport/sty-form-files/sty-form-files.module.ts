import { Module } from '@nestjs/common';
import { StyFormFilesService } from './sty-form-files.service';
import { StyFormFilesRepository } from './sty-form-files.repository';

@Module({
    providers: [StyFormFilesService, StyFormFilesRepository],
    exports: [StyFormFilesService, StyFormFilesRepository],
})
export class StyFormFilesModule {}
