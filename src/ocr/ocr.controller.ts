import {
    Controller,
    Post,
    UploadedFile,
    UseInterceptors,
    Body,
    BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { OcrService } from './ocr.service';

const ALLOWED_EXTENSIONS = /\.(pdf|jpe?g|png|webp|xlsx)$/i;

@Controller('ocr')
export class OcrController {
    constructor(private readonly ocrService: OcrService) {}

    /**
     * POST /ocr/extract
     * Form-Data:
     *  - file: (Binary File)
     *  - mode: "document" | "photo" (optional, default "document")
     *  - forceOcr: "true" | "false" (optional, default "false")
     *  - includeDetails: "true" | "false" (optional, default "false")
     */
    @Post('extract')
    @UseInterceptors(
        FileInterceptor('file', {
            limits: {
                fileSize: 15 * 1024 * 1024, // จำกัดไม่เกิน 15 MB ต่อไฟล์
            },
            fileFilter: (_req, file, cb) => {
                if (!ALLOWED_EXTENSIONS.test(file.originalname)) {
                    return cb(
                        new BadRequestException(
                            'รองรับเฉพาะไฟล์ PDF, รูปภาพ (JPG/PNG/WEBP) และ Excel (XLSX) เท่านั้น',
                        ),
                        false,
                    );
                }
                cb(null, true);
            },
        }),
    )
    async extractDocument(
        @UploadedFile() file: Express.Multer.File,
        @Body('mode') mode?: string,
        @Body('forceOcr') forceOcr?: string,
        @Body('includeDetails') includeDetails?: string,
    ) {
        return this.ocrService.extractDocument(file, {
            mode: mode === 'photo' ? 'photo' : 'document',
            forceOcr: forceOcr === 'true',
            includeDetails: includeDetails === 'true',
        });
    }
}
