import {
    BadRequestException,
    Injectable,
    Logger,
    OnModuleInit,
} from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';

export interface RawOcrTemplate {
    model?: string;
    prompt: string | string[];
    schema: Record<string, unknown>;
}

export interface LoadedOcrTemplate {
    docType: string;
    model?: string;
    prompt: string;
    schema: Record<string, unknown>;
}

const VALID_DOC_TYPE_REGEX = /^[a-z0-9_-]+$/;

@Injectable()
export class OcrTemplateLoader implements OnModuleInit {
    private readonly logger = new Logger(OcrTemplateLoader.name);
    private readonly templatesDir: string;

    constructor() {
        this.templatesDir = path.resolve(
            process.env.OCR_TEMPLATES_DIR ||
                path.join(process.cwd(), 'public', 'ocr', 'templates'),
        );
    }

    onModuleInit(): void {
        if (!fs.existsSync(this.templatesDir)) {
            throw new Error(
                `OCR templates directory not found: ${this.templatesDir}`,
            );
        }

        const files = fs
            .readdirSync(this.templatesDir)
            .filter((file) => file.endsWith('.json'));

        if (files.length === 0) {
            this.logger.warn(
                `No JSON templates found in ${this.templatesDir}`,
            );
            return;
        }

        for (const file of files) {
            const docType = path.basename(file, '.json');
            const fullPath = path.join(this.templatesDir, file);
            this.readAndValidateTemplate(fullPath, docType);
        }

        this.logger.log(
            `Validated ${files.length} OCR template(s) from ${this.templatesDir}: ${files.join(', ')}`,
        );
    }

    loadTemplate(docType: string): LoadedOcrTemplate {
        const sanitized = this.sanitizeDocType(docType);
        const filePath = path.resolve(this.templatesDir, `${sanitized}.json`);

        // Prevent path traversal outside templatesDir
        if (!filePath.startsWith(this.templatesDir + path.sep)) {
            throw new BadRequestException(`Invalid docType: "${docType}"`);
        }

        if (!fs.existsSync(filePath)) {
            throw new BadRequestException(
                `OCR template not found for docType "${sanitized}"`,
            );
        }

        try {
            return this.readAndValidateTemplate(filePath, sanitized);
        } catch (error: any) {
            if (error instanceof BadRequestException) {
                throw error;
            }
            this.logger.error(
                `Failed to load OCR template "${sanitized}": ${error?.message || error}`,
            );
            throw new BadRequestException(
                `Invalid OCR template for docType "${sanitized}"`,
            );
        }
    }

    private sanitizeDocType(docType: string): string {
        const normalized = String(docType || '').trim().toLowerCase();
        if (!normalized || !VALID_DOC_TYPE_REGEX.test(normalized)) {
            throw new BadRequestException(
                `Invalid docType "${docType}". Only lowercase letters, digits, hyphens, and underscores are allowed.`,
            );
        }
        return normalized;
    }

    private readAndValidateTemplate(
        filePath: string,
        docType: string,
    ): LoadedOcrTemplate {
        const rawContent = fs.readFileSync(filePath, 'utf8');
        let parsed: RawOcrTemplate;

        try {
            parsed = JSON.parse(rawContent);
        } catch (error: any) {
            throw new Error(
                `Invalid JSON in template "${filePath}": ${error?.message || error}`,
            );
        }

        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
            throw new Error(`Template "${filePath}" must be a JSON object`);
        }

        if (parsed.model !== undefined && (typeof parsed.model !== 'string' || !parsed.model.trim())) {
            throw new Error(
                `Template "${filePath}" field "model" must be a non-empty string when provided`,
            );
        }

        let prompt: string;
        if (typeof parsed.prompt === 'string') {
            prompt = parsed.prompt.trim();
        } else if (
            Array.isArray(parsed.prompt) &&
            parsed.prompt.every((line) => typeof line === 'string')
        ) {
            prompt = parsed.prompt.join('\n').trim();
        } else {
            throw new Error(
                `Template "${filePath}" field "prompt" must be a string or string[]`,
            );
        }

        if (!prompt) {
            throw new Error(
                `Template "${filePath}" field "prompt" must not be empty`,
            );
        }

        if (
            !parsed.schema ||
            typeof parsed.schema !== 'object' ||
            Array.isArray(parsed.schema)
        ) {
            throw new Error(
                `Template "${filePath}" field "schema" must be a JSON object`,
            );
        }

        return {
            docType,
            model: parsed.model?.trim() || undefined,
            prompt,
            schema: parsed.schema,
        };
    }
}
