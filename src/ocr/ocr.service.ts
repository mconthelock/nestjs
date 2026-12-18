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

export type OcrProvider = 'gemini' | 'openai' | 'none';

export interface LlmConfig {
    model?: string;
    prompt?: string | string[];
    schema?: Record<string, unknown>;
}

export interface ExtractTemplateOptions {
    docType: string;
    mode?: 'document' | 'photo';
    maxPages?: number;
    provider?: OcrProvider;
    model?: string;
    includeRaw?: boolean;
}

const VALID_PROVIDERS: readonly OcrProvider[] = ['gemini', 'openai', 'none'];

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
     * สกัดข้อมูลเอกสารแบบมีโครงสร้าง JSON ด้วย Template + LLM ผ่าน Python Sidecar (POST /extract)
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
        const model = options.model?.trim().toLowerCase();
        const mode: 'document' | 'photo' =
            options.mode === 'photo' ? 'photo' : 'document';
        const maxPages = options.maxPages ?? 100;
        if (!Number.isInteger(maxPages) || maxPages <= 0) {
            throw new BadRequestException(
                'maxPages ต้องเป็นจำนวนเต็มที่มากกว่า 0',
            );
        }

        const normalizedProvider = String(options.provider ?? 'none')
            .trim()
            .toLowerCase() as OcrProvider;
        const provider: OcrProvider = normalizedProvider || 'none';
        if (!VALID_PROVIDERS.includes(provider)) {
            throw new BadRequestException(
                `Invalid provider "${options.provider}". Allowed values: ${VALID_PROVIDERS.join(', ')}`,
            );
        }

        const useLlm = provider !== 'none';
        const includeRaw = Boolean(options.includeRaw);

        this.logger.log(
            `Start template extract: ${filename} (docType=${template.docType}, mode=${mode}, maxPages=${maxPages}, provider=${provider}, includeRaw=${includeRaw})`,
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
        formData.append('max_pages', String(maxPages));
        formData.append('provider', provider);
        formData.append('include_raw', String(includeRaw));
        if (useLlm) {
            const llmConfig: LlmConfig = {
                ...(model ? { model: model } : {model: 'gpt-6-luna'}),
                prompt: template.prompt,

                schema: template.schema,
            };
            formData.append('llm_config', JSON.stringify(llmConfig));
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

        const llmError = payload?.llm_error || payload?.gemini_error;
        if (useLlm && (llmError || !payload?.data)) {
            this.logger.error(
                `LLM extraction failed (provider=${provider}, docType=${template.docType}, filename=${filename}): ${llmError || 'Missing data field in response'}`,
            );
            throw new BadGatewayException(
                llmError || 'OCR Sidecar did not return structured data',
            );
        }

        let data: unknown;
        if (template.docType === 'customs' && !useLlm) {
            data = this.customsParserService.parse(payload);
        } else {
            data = useLlm ? payload.data : (payload.data ?? payload);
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
