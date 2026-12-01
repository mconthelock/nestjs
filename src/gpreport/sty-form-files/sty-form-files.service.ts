import { Injectable } from '@nestjs/common';
import { StyFormFilesRepository } from './sty-form-files.repository';
import { STY_FORM_FILES } from 'src/common/Entities/gpreport/table/STY_FORM_FILES.entity';

@Injectable()
export class StyFormFilesService {
    constructor(private readonly repo: StyFormFilesRepository) {}

    create(data: STY_FORM_FILES) {
        return this.repo.create(data);
    }
}
