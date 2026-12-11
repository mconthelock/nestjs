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

const ALLOWED_EXTENSIONS = /\.(pdf|jpe?g|png|webp)$/i;

@Controller('ocr')
export class OcrController {
    constructor(private readonly ocrService: OcrService) {}

    /**
     * POST /ocr/extract
     * Form-Data:
     *  - file: (Binary File - PDF / JPG / PNG / WEBP)
     *  - docType (or doc_type): "po" | "invoice" | "do" | "customs"
     *  - mode: "document" | "photo" (optional, default "document")
     *  - useGemini (or use_gemini): "true" | "false" (optional, default "true")
     *  - includeRaw (or include_raw): "true" | "false" (optional, default "false")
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
                            'รองรับเฉพาะไฟล์ PDF และรูปภาพ (JPG/PNG/WEBP) เท่านั้น',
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
        @Body('docType') docType: string,
        @Body('mode') mode?: string,
        @Body('useGemini') useGemini?: string,
        @Body('includeRaw') includeRaw?: string,
    ) {
        return this.ocrService.extractWithTemplate(file, {
            docType: docType,
            mode: mode === 'photo' ? 'photo' : 'document',
            useGemini: useGemini == 'false' || useGemini === undefined ? false : true,
            includeRaw: includeRaw == 'false' || includeRaw === undefined ? false : true,
        });
    }
}
