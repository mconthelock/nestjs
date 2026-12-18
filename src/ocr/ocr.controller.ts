import {
    Controller,
    Post,
    UploadedFile,
    UseInterceptors,
    Body,
    BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { OcrProvider, OcrService } from './ocr.service';

const ALLOWED_EXTENSIONS = /\.(pdf|jpe?g|png|webp)$/i;

@Controller('ocr')
export class OcrController {
    constructor(private readonly ocrService: OcrService) {}

    /**
     * POST /ocr/extract
     * Form-Data:
     *  - file: (Binary File - PDF / JPG / PNG / WEBP)
     *  - docType: "po" | "invoice" | "do" | "customs"
     *  - mode: "document" | "photo" (optional, default "document")
     *  - maxPages: number (optional, default 100)
     *  - provider: "gemini" | "openai" | "none" (optional, default "none")
     *  - includeRaw: "true" | "false" (optional, default "false")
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
        @Body('maxPages') maxPages?: string,
        @Body('provider') provider?: string,
        @Body('model') model?: string,
        @Body('includeRaw') includeRaw?: string,
    ) {
        const parsedMaxPages =
            maxPages !== undefined && maxPages !== ''
                ? Number(maxPages)
                : undefined;

        return this.ocrService.extractWithTemplate(file, {
            docType,
            mode: mode === 'photo' ? 'photo' : 'document',
            maxPages: parsedMaxPages,
            provider: provider
                ? (provider.trim().toLowerCase() as OcrProvider)
                : undefined,
            model: model?.trim().toLowerCase(),
            includeRaw: String(includeRaw).toLowerCase() === 'true',
        });
    }
}
