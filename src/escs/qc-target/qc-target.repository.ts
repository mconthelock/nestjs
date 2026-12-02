import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { DataSource } from 'typeorm';
import { LOSS_TARGET_MASTER } from 'src/common/Entities/escs/table/LOSS_TARGET_MASTER.entity';
import { SaveQcTargetDto } from './dto/save-qc-target.dto';

@Injectable()
export class QcTargetRepository extends BaseRepository {
    constructor(@InjectDataSource('mitsuConnection') ds: DataSource) {
        super(ds); // นำค่าไปเก็บและใช้ใน BaseRepository
    }

    async find() {
        return this.manager.query(`
            SELECT ltm.*, ps.SSEC AS SEC_NAME
            FROM ESCCHKSHT.LOSS_TARGET_MASTER ltm
            LEFT JOIN AMEC.PSECTION ps ON ltm.SSEC = ps.SSECCODE
        `);
    }

    save(dto: SaveQcTargetDto) {
        return this.getRepository(LOSS_TARGET_MASTER).save(dto);
    }

    delete(id: number) {
        return this.getRepository(LOSS_TARGET_MASTER).delete({ ID: id });
    }

    getPinLayout(){
        return this.manager.query(`
            SELECT *
            FROM ESCCHKSHT.PIN_LAYOUT
        `);
    }
}
