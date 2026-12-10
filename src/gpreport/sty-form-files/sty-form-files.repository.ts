import { Injectable } from '@nestjs/common';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { DataSource, In } from 'typeorm';
import { InjectDataSource } from '@nestjs/typeorm';
import { STY_FORM_FILES } from 'src/common/Entities/gpreport/table/STY_FORM_FILES.entity';

@Injectable()
export class StyFormFilesRepository extends BaseRepository {
    constructor(@InjectDataSource('gpreportConnection') ds: DataSource) {
        super(ds); // นำค่าไปเก็บและใช้ใน BaseRepository
    }

    create(data: STY_FORM_FILES) {
        return this.getRepository(STY_FORM_FILES).save(data);
    }

    deleteByFileId(fileId: number | number[]) {
        if (Array.isArray(fileId)) {
            return this.getRepository(STY_FORM_FILES).delete({
                FILE_ID: In(fileId),
            });
        }
        return this.getRepository(STY_FORM_FILES).delete({
            FILE_ID: fileId,
        });
    }
}
