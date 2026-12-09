import { Injectable } from '@nestjs/common';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { DataSource } from 'typeorm';
import { InjectDataSource } from '@nestjs/typeorm';
import { SEQUENCEORG } from 'src/common/Entities/webform/table/SEQUENCEORG.entity';
import { AMECUSERALL } from 'src/common/Entities/amec/views/AMECUSERALL.entity';
import { SearchSequenceOrgDto } from './dto/search-sequence-org.dto';
import {
    findManagersByEmpno,
    findSubordinatesByEmpno,
} from './sequence-org.helper';

@Injectable()
export class SequenceOrgRepository extends BaseRepository {
    constructor(@InjectDataSource('mitsuConnection') ds: DataSource) {
        super(ds); // นำค่าไปเก็บและใช้ใน BaseRepository
    }

    findAll() {
        return this.getRepository(SEQUENCEORG).find();
    }

    async getManager(empno: string, selectFields?: string[]) {
        return findManagersByEmpno(
            this.getRepository(SEQUENCEORG),
            empno,
            selectFields,
        );
    }

    async getSubordinates(empno: string) {
        return findSubordinatesByEmpno(
            this.getRepository(SEQUENCEORG),
            this.getRepository(AMECUSERALL),
            empno,
        );
    }

    async search(dto: SearchSequenceOrgDto): Promise<SEQUENCEORG[]> {
        return await this.getRepository(SEQUENCEORG).find({ where: dto });
    }

    async getByPosition(VORGNO: string, SPOSCODE: string) {
        return await this.getRepository(SEQUENCEORG).findOne({
            where: {
                VORGNO: VORGNO,
                SPOSCODE: SPOSCODE,
            },
            relations: ['EMPINFO'],
        });
    }
}
