import { Injectable } from '@nestjs/common';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { DataSource } from 'typeorm';
import { InjectDataSource } from '@nestjs/typeorm';
import { SearchIsFileDto } from './dto/search-is-file.dto';
import { IS_FILE } from 'src/common/Entities/webform/table/IS_FILE.entity';
import { CreateIsFileDto } from './dto/create-is-file.dto';
import { QueryHandleFileFormDto } from 'src/webform/handle-file-form/dto/search-handle-file-form.dto';

@Injectable()
export class IsFileRepository extends BaseRepository {
    constructor(@InjectDataSource('mitsuConnection') ds: DataSource) {
        super(ds); // นำค่าไปเก็บและใช้ใน BaseRepository
    }

    async getFile(dto: QueryHandleFileFormDto) {
        return this.getRepository(IS_FILE).find({
            where: dto,
            order: {
                FILE_ID: 'ASC',
            },
        });
    }

    async getNextSeq(dto: SearchIsFileDto) {
        return this.getRepository(IS_FILE).find({
            where: {
                NFRMNO: dto.NFRMNO,
                VORGNO: dto.VORGNO,
                CYEAR: dto.CYEAR,
                CYEAR2: dto.CYEAR2,
                NRUNNO: dto.NRUNNO,
            },
            order: {
                FILE_ID: 'DESC',
            },
            take: 1,
        });
    }

    async insert(dto: CreateIsFileDto) {
        return await this.getRepository(IS_FILE).insert(dto);
    }

    async create(dto: CreateIsFileDto) {
        return await this.getRepository(IS_FILE).save(dto);
    }

    async deleteById(id: number) {
        return this.getRepository(IS_FILE).delete({ FILE_ID: id });
    }
}
