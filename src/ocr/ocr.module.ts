import { Module } from '@nestjs/common';
import { OcrController } from './ocr.controller';
import { OcrService } from './ocr.service';

@Module({
    controllers: [OcrController],
    providers: [OcrService],
    exports: [OcrService], // สำคัญ! Export ไว้เพื่อให้ PoModule และ WarehouseModule เรียกใช้ได้
})
export class OcrModule {}
