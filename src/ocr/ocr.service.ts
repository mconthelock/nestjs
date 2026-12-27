import {
    Injectable,
    BadRequestException,
    BadGatewayException,
    Logger,
} from '@nestjs/common';
import sharp from 'sharp';
import { OcrTemplateExtractResponse } from './dto/ocr-response.dto';
import { OcrTemplateLoader } from './ocr-template.loader';
import { CustomsParserService } from './customs-parser.service';

export interface ExtractTemplateOptions {
    docType: string;
    mode?: 'document' | 'photo';
    includeRaw?: boolean;
    useGemini?: boolean;
    /** Optional context appended to the template's Gemini prompt (e.g. candidate product catalog). */
    promptAppendix?: string;
}

@Injectable()
export class OcrService {
    private readonly logger = new Logger(OcrService.name);
    private readonly ocrServiceUrl =
        process.env.OCR_SIDECAR_URL ||
        process.env.OCR_SERVICE_URL ||
        'http://127.0.0.1:8001';
    private readonly timeoutMs = Math.max(
        Number(process.env.OCR_TIMEOUT_MS || 90000),
        90000,
    );

    constructor(
        private readonly templateLoader: OcrTemplateLoader,
        private readonly customsParserService: CustomsParserService,
    ) {}

    /**
     * สกัดข้อมูลเอกสารแบบมีโครงสร้าง JSON ด้วย Template + Gemini ผ่าน Python Sidecar (POST /extract)
     */
    async extractWithTemplate<T = Record<string, unknown>>(
        file: Express.Multer.File,
        options: ExtractTemplateOptions,
    ): Promise<OcrTemplateExtractResponse<T>> {
        if (!file || !file.buffer?.length) {
            throw new BadRequestException('กรุณาแนบไฟล์เอกสาร');
        }

        const template = this.templateLoader.loadTemplate(options.docType);
        const startTime = Date.now();
        const filename = this.decodeThaiFilename(file.originalname);
        const ext = filename.split('.').pop()?.toLowerCase() || '';
        const mode: 'document' | 'photo' =
            options.mode === 'photo' ? 'photo' : 'document';
        const includeRaw = Boolean(options.includeRaw);
        const useGemini =
            options.useGemini !== undefined
                ? options.useGemini
                : template.docType !== 'customs';

        this.logger.log(
            `Start template extract: ${filename} (docType=${template.docType}, mode=${mode}, useGemini=${useGemini}, includeRaw=${includeRaw})`,
        );

        const isImage = ['jpg', 'jpeg', 'png', 'webp'].includes(ext);
        let uploadBuffer = file.buffer;
        let uploadMime = file.mimetype || 'application/octet-stream';
        let uploadName = filename;

        if (isImage) {
            uploadBuffer = await sharp(file.buffer)
                .rotate()
                .resize({ width: 1800, withoutEnlargement: true })
                .jpeg({ quality: 88 })
                .toBuffer();
            uploadMime = 'image/jpeg';
            uploadName = filename.replace(/\.[^.]+$/, '.jpg');
        }

        const formData = new FormData();
        const blob = new Blob([new Uint8Array(uploadBuffer)], {
            type: uploadMime,
        });
        formData.append('file', blob, uploadName);
        formData.append('document_type', template.docType.toUpperCase());
        formData.append('mode', mode);
        formData.append('use_gemini', String(useGemini));
        formData.append('output_json', 'true');
        formData.append('include_raw', String(includeRaw));
        if (useGemini) {
            const finalPrompt = options.promptAppendix?.trim()
                ? `${template.prompt}\n\n${options.promptAppendix.trim()}`
                : template.prompt;
            formData.append('gemini_prompt', finalPrompt);
            formData.append('response_schema', JSON.stringify(template.schema));
            if (template.model) {
                formData.append('gemini_model', template.model);
            }
        }

        let payload: any;
        try {
            const response = await fetch(`${this.ocrServiceUrl}/extract`, {
                method: 'POST',
                body: formData,
                signal: AbortSignal.timeout(this.timeoutMs),
            });

            if (!response.ok) {
                const errBody = await response.text();
                this.logger.error(
                    `Python OCR Sidecar HTTP ${response.status} (docType=${template.docType}): ${errBody}`,
                );
                throw new BadGatewayException(
                    `OCR Sidecar returned HTTP ${response.status}`,
                );
            }

            payload = await response.json();
        } catch (error: any) {
            if (error instanceof BadGatewayException) {
                throw error;
            }
            this.logger.error(
                `Failed to call Python OCR Sidecar (docType=${template.docType}): ${error?.message || error}`,
            );
            throw new BadGatewayException(
                'Unable to reach OCR Sidecar or request timed out',
            );
        }

        if (useGemini && (payload?.gemini_error || !payload?.data)) {
            this.logger.error(
                `Gemini extraction failed (docType=${template.docType}, filename=${filename}): ${payload?.gemini_error || 'Missing data field in response'}`,
            );
            throw new BadGatewayException(
                payload?.gemini_error ||
                    'OCR Sidecar did not return structured data',
            );
        }

        let data: unknown;
        if (template.docType === 'customs' && !useGemini) {
            data = this.customsParserService.parse(payload);
        } else {
            data = useGemini ? payload.data : (payload.data ?? payload);
        }

        return {
            filename,
            doc_type: template.docType,
            page_count: Number(
                payload.page_count ?? payload.pages?.length ?? 0,
            ),
            avg_confidence: Number(payload.avg_confidence ?? 0),
            elapsed_ms: Number(payload.elapsed_ms ?? Date.now() - startTime),
            data: data as T,
        };
    }

    private decodeThaiFilename(name: string): string {
        if (!name || /[\u0E00-\u0E7F]/.test(name)) {
            return name;
        }
        try {
            const decoded = Buffer.from(name, 'latin1').toString('utf8');
            return decoded.includes('\uFFFD') ? name : decoded;
        } catch {
            return name;
        }
    }
}
