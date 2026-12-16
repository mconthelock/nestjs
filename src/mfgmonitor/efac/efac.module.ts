import { Module } from '@nestjs/common';
import { QrPmmotorModule } from './qr-pmmotor/qr-pmmotor.module';

@Module({
    imports: [QrPmmotorModule],
})
export class EfacModule {}
