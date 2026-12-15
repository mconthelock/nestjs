import { Module } from '@nestjs/common';
import { QrPmmotorService } from './qr-pmmotor.service';
import { QrPmmotorController } from './qr-pmmotor.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PM08_SERIAL_NO } from 'src/common/Entities/innovat/table/PM08_SERIAL_NO.entity';
import { QRPMMOTOR_SERIAL_VIEW } from 'src/common/Entities/innovat/views/QRPMMOTOR_SERIAL_VIEW.entity';
import { QRPMMOTOR_LABEL_VIEW } from 'src/common/Entities/innovat/views/QRPMMOTOR_LABEL_VIEW.entity';
import { QrPmmotorRepository } from './qr-pmmotor.repository';
import { PM08_SERIAL_ACTION } from 'src/common/Entities/innovat/table/PM08_SERIAL_ACTION.entity';

@Module({
    imports: [
        TypeOrmModule.forFeature(
            [PM08_SERIAL_NO, QRPMMOTOR_SERIAL_VIEW, QRPMMOTOR_LABEL_VIEW, PM08_SERIAL_ACTION],
            'mitsuConnection',
        ),
    ],
    controllers: [QrPmmotorController],
    providers: [QrPmmotorService, QrPmmotorRepository],
})
export class QrPmmotorModule {}
