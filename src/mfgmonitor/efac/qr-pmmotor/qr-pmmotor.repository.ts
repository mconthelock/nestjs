import { Injectable } from '@nestjs/common';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { DataSource, In, Like } from 'typeorm';
import { InjectDataSource } from '@nestjs/typeorm';
import { QrPmmotorLabelDataDto } from './dto/qr-pmmotor.dto';
import { QRPMMOTOR_LABEL_VIEW } from 'src/common/Entities/innovat/views/QRPMMOTOR_LABEL_VIEW.entity';
import { PM08_SERIAL_ACTION } from 'src/common/Entities/innovat/table/PM08_SERIAL_ACTION.entity';
import { QrPmmotorSubscriber } from './qr-pmmotor.subscriber';

@Injectable()
export class QrPmmotorRepository extends BaseRepository {
    constructor(@InjectDataSource('mitsuConnection') ds: DataSource) {
        super(ds); // นำค่าไปเก็บและใช้ใน BaseRepository
        ds.subscribers.push(new QrPmmotorSubscriber());
    }

    getLabelData(data: QrPmmotorLabelDataDto) {
        return this.getRepository(QRPMMOTOR_LABEL_VIEW).find({
            where: data,
        });
    }

    getByOrder(order: string) {
        return this.getRepository(QRPMMOTOR_LABEL_VIEW).findOne({
            where: {
                P08ORD: Like(`%${order}%`),
            },
        });
    }

    create(data: Partial<PM08_SERIAL_ACTION> | Partial<PM08_SERIAL_ACTION>[]) {
        if (Array.isArray(data)) {
            return this.getRepository(PM08_SERIAL_ACTION).save(data, { chunk: 500 });
        }
        return this.getRepository(PM08_SERIAL_ACTION).save(data);
    }
}
