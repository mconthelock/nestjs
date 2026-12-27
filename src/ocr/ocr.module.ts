import { Module } from '@nestjs/common';
import { OcrController } from './ocr.controller';
import { OcrService } from './ocr.service';
import { OcrTemplateLoader } from './ocr-template.loader';
import { CustomsParserService } from './customs-parser.service';

@Module({
    controllers: [OcrController],
    providers: [OcrTemplateLoader, CustomsParserService, OcrService],
    exports: [OcrService, OcrTemplateLoader, CustomsParserService], // สำคัญ! Export ไว้เพื่อให้ PoModule และ WarehouseModule เรียกใช้ได้
})
export class OcrModule {}
