import { Injectable } from '@nestjs/common';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { DataSource } from 'typeorm';
import { InjectDataSource } from '@nestjs/typeorm';
import { STY_CHEMICAL_SECDETAIL } from 'src/common/Entities/gpreport/table/STY_CHEMICAL_SECDETAIL.entity';

@Injectable()
export class SectionDetailRepository extends BaseRepository {
    constructor(@InjectDataSource('gpreportConnection') ds: DataSource) {
        super(ds); // นำค่าไปเก็บและใช้ใน BaseRepository
    }
    create(data: Partial<STY_CHEMICAL_SECDETAIL>) {
        return this.getRepository(STY_CHEMICAL_SECDETAIL).save(data);
    }

}
