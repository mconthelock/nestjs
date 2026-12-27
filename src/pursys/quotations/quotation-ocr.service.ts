import {
    BadRequestException,
    Injectable,
    Logger,
    NotFoundException,
    StreamableFile,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import * as crypto from 'crypto';
import * as path from 'path';
import { createReadStream, promises as fs } from 'fs';
import { OcrService } from 'src/ocr/ocr.service';
import { Product, ProductStatus } from 'src/common/Entities/pursys/table/PRODUCTS.entity';
import { ProductPrice } from 'src/common/Entities/pursys/table/PRODUCT_PRICES.entity';
import { Vendors } from 'src/common/Entities/pursys/table/VENDORS.entity';
import { buildContentDisposition, getMimeType, safeJoin } from 'src/common/utils/files.utils';
import { RematchQuotationItemDto } from './dto/parse-quotation-document.dto';

export type ProductMatchStatus =
    | 'EXACT'
    | 'LIKELY_MATCH'
    | 'POSSIBLE_DUPLICATE'
    | 'NEW_ITEM';

export interface ProductMatchCandidate {
    productId: number;
    sku: string;
    name: string;
    unitCode: string;
    defaultVendorCode: string | null;
    lastPurchasePrice: number | null;
    score: number;
    isSameVendor: boolean;
}

export interface ParsedQuotationItemResult {
    line_no: string | null;
    raw_sku: string | null;
    raw_name: string;
    UNIT_CODE: string;
    UNIT_PRICE: number | null;
    CURRENCY_CODE: string;
    MIN_QUANTITY: number;
    LEAD_TIME_DAYS: number;
    REMARKS: string | null;
    PRODUCT_ID: number | null;
    match: {
        status: ProductMatchStatus;
        confidence: number;
        source: 'AI' | 'DB' | 'NONE';
        reason: string;
        matchedProduct: ProductMatchCandidate | null;
        alternatives: ProductMatchCandidate[];
    };
}

export interface ParseQuotationDocumentResult {
    document: {
        storedName: string;
        originalName: string;
        mimeType: string;
        size: number;
        url: string;
    };
    ocr: {
        filename: string;
        pageCount: number;
        avgConfidence: number;
        elapsedMs: number;
        vendorCatalogCount: number;
    };
    header: {
        QUOTATION_NO: string | null;
        VENDOR_CODE: string | null;
        VENDOR_NAME: string | null;
        VENDOR_TAX_ID: string | null;
        QUOTATION_DATE: string | null;
        VALID_FROM: string | null;
        VALID_TO: string | null;
        CURRENCY_CODE: string;
        REMARKS: string | null;
    };
    suggestedVendor: {
        code: string;
        name: string;
        taxNo: string | null;
        matchBy: 'INPUT' | 'TAX_ID' | 'NAME';
    } | null;
    items: ParsedQuotationItemResult[];
    summary: {
        totalItems: number;
        autoMatched: number;
        needsReview: number;
        potentialNew: number;
    };
}

interface RawOcrQuotationItem {
    line_no?: string | null;
    raw_sku?: string | null;
    raw_name?: string | null;
    unit_code?: string | null;
    unit_price?: number | string | null;
    currency_code?: string | null;
    min_quantity?: number | string | null;
    lead_time_days?: number | string | null;
    remarks?: string | null;
    matched_product_id?: number | string | null;
    match_confidence?: number | string | null;
    match_reason?: string | null;
    alternative_product_ids?: Array<number | string> | null;
}

interface RawOcrQuotationPayload {
    quotation_no?: string | null;
    vendor_name?: string | null;
    vendor_tax_id?: string | null;
    quotation_date?: string | null;
    valid_from?: string | null;
    valid_to?: string | null;
    currency_code?: string | null;
    payment_term?: string | null;
    delivery_term?: string | null;
    remarks?: string | null;
    items?: RawOcrQuotationItem[];
}

const SAFE_FILENAME_REGEX = /^[A-Za-z0-9._-]+$/;
const ALLOWED_DOC_EXTENSIONS = new Set(['.pdf', '.jpg', '.jpeg', '.png', '.webp']);
const MAX_PROMPT_PRODUCTS = 250;
const STOP_TOKENS = new Set([
    'pcs',
    'pce',
    'pc',
    'set',
    'box',
    'unit',
    'ea',
    'nos',
    'no',
    'qty',
    'for',
    'and',
    'the',
    'with',
    'size',
    'type',
    'model',
    'item',
    'part',
    'บาท',
    'ชิ้น',
    'อัน',
    'ชุด',
    'กล่อง',
    'จำนวน',
    'รายการ',
]);

@Injectable()
export class QuotationOcrService {
    private readonly logger = new Logger(QuotationOcrService.name);

    constructor(
        private readonly ocrService: OcrService,
        @InjectRepository(Product, 'mitsuConnection')
        private readonly productRepo: Repository<Product>,
        @InjectRepository(ProductPrice, 'mitsuConnection')
        private readonly productPriceRepo: Repository<ProductPrice>,
        @InjectRepository(Vendors, 'mitsuConnection')
        private readonly vendorRepo: Repository<Vendors>,
    ) {}

    getDocumentsDir(): string {
        const base = process.env.AMEC_FILE_PATH
            ? path.join(process.env.AMEC_FILE_PATH, process.env.STATE || 'dev')
            : path.join(process.cwd(), 'public');
        return path.resolve(base, 'pursys', 'quotations');
    }

    async saveDocument(
        file: Express.Multer.File,
        publicBaseUrl: string,
    ): Promise<ParseQuotationDocumentResult['document']> {
        if (!file || !file.buffer?.length) {
            throw new BadRequestException('Please attach a quotation PDF or image file');
        }

        const originalName = this.decodeFilename(file.originalname || 'quotation.pdf');
        const ext = path.extname(originalName).toLowerCase() || '.pdf';
        if (!ALLOWED_DOC_EXTENSIONS.has(ext)) {
            throw new BadRequestException(
                'Only PDF, JPG, PNG, and WEBP files are supported',
            );
        }

        const dir = this.getDocumentsDir();
        await fs.mkdir(dir, { recursive: true });

        const stamp = new Date()
            .toISOString()
            .replace(/[-:T.Z]/g, '')
            .slice(0, 14);
        const rand = crypto.randomBytes(4).toString('hex');
        const storedName = `QT_${stamp}_${rand}${ext}`;
        const fullPath = safeJoin(dir, storedName);

        await fs.writeFile(fullPath, file.buffer);

        const cleanBase = publicBaseUrl.replace(/\/+$/, '');
        const url = `${cleanBase}/pursys/quotations/documents/${encodeURIComponent(storedName)}`;

        return {
            storedName,
            originalName,
            mimeType: file.mimetype || getMimeType(storedName),
            size: file.size || file.buffer.length,
            url,
        };
    }

    async getDocumentStream(filename: string): Promise<StreamableFile> {
        const trimmed = (filename || '').trim();
        if (!trimmed || !SAFE_FILENAME_REGEX.test(trimmed)) {
            throw new BadRequestException('Invalid document filename');
        }

        const dir = this.getDocumentsDir();
        const fullPath = safeJoin(dir, trimmed);

        try {
            await fs.access(fullPath);
        } catch {
            throw new NotFoundException(`Quotation document '${trimmed}' not found`);
        }

        const stream = createReadStream(fullPath);
        return new StreamableFile(stream, {
            type: getMimeType(trimmed),
            disposition: buildContentDisposition(trimmed, 'open'),
        });
    }

    async parseAndMatchDocument(
        file: Express.Multer.File,
        options: {
            vendorCode?: string;
            mode?: 'document' | 'photo';
            publicBaseUrl: string;
        },
    ): Promise<ParseQuotationDocumentResult> {
        // 1. Persist uploaded file once so user can reference DOCUMENT_URL immediately
        const document = await this.saveDocument(file, options.publicBaseUrl);

        // 2. Pre-load vendor-scoped products if vendorCode was provided
        const inputVendorCode = options.vendorCode?.trim() || null;
        let vendorProducts: Product[] = [];
        let vendorProductIds = new Set<number>();

        if (inputVendorCode) {
            vendorProducts = await this.loadVendorProducts(inputVendorCode);
            vendorProductIds = new Set(vendorProducts.map((p) => Number(p.ID)));
        }

        const promptAppendix =
            vendorProducts.length > 0
                ? this.buildCatalogPromptAppendix(inputVendorCode!, vendorProducts)
                : undefined;

        // 3. Call Python OCR Sidecar (OpenThai OCR + Gemini extraction + AI mapping)
        const ocrRes = await this.ocrService.extractWithTemplate<RawOcrQuotationPayload>(
            file,
            {
                docType: 'quotation',
                mode: options.mode === 'photo' ? 'photo' : 'document',
                useGemini: true,
                promptAppendix,
            },
        );

        const raw = ocrRes.data || {};

        // 4. Resolve Vendor (input vendorCode takes precedence; else auto-match VENDORS)
        const suggestedVendor = await this.resolveVendor(
            inputVendorCode,
            raw.vendor_name,
            raw.vendor_tax_id,
        );
        const resolvedVendorCode = suggestedVendor?.code || inputVendorCode || null;

        // If vendor was auto-resolved after OCR, load its products for DB scoring boost
        if (!inputVendorCode && resolvedVendorCode) {
            vendorProducts = await this.loadVendorProducts(resolvedVendorCode);
            vendorProductIds = new Set(vendorProducts.map((p) => Number(p.ID)));
        }

        // 5. Normalize Header
        const headerCurrency = this.normalizeCurrency(raw.currency_code);
        const quotationDate = this.normalizeDate(raw.quotation_date);
        const validFrom = this.normalizeDate(raw.valid_from) || quotationDate;
        const validTo = this.normalizeDate(raw.valid_to);
        const remarksParts = [
            raw.remarks?.trim(),
            raw.payment_term?.trim() ? `Payment: ${raw.payment_term.trim()}` : null,
            raw.delivery_term?.trim() ? `Delivery: ${raw.delivery_term.trim()}` : null,
        ].filter(Boolean);

        // 6. Match & verify every extracted line item (AI + cross-vendor DB duplicate guard)
        const rawItems = Array.isArray(raw.items) ? raw.items : [];
        const items = await this.matchExtractedItems(
            rawItems,
            headerCurrency,
            vendorProducts,
            vendorProductIds,
            resolvedVendorCode,
        );

        return {
            document,
            ocr: {
                filename: ocrRes.filename,
                pageCount: ocrRes.page_count,
                avgConfidence: ocrRes.avg_confidence,
                elapsedMs: ocrRes.elapsed_ms,
                vendorCatalogCount: vendorProducts.length,
            },
            header: {
                QUOTATION_NO: raw.quotation_no?.trim() || null,
                VENDOR_CODE: resolvedVendorCode,
                VENDOR_NAME:
                    suggestedVendor?.name || raw.vendor_name?.trim() || null,
                VENDOR_TAX_ID: raw.vendor_tax_id?.trim() || null,
                QUOTATION_DATE: quotationDate,
                VALID_FROM: validFrom,
                VALID_TO: validTo,
                CURRENCY_CODE: headerCurrency,
                REMARKS: remarksParts.length > 0 ? remarksParts.join(' | ') : null,
            },
            suggestedVendor,
            items,
            summary: this.buildSummary(items),
        };
    }

    async rematchItems(
        vendorCode: string | undefined,
        items: RematchQuotationItemDto[],
    ): Promise<{
        items: ParsedQuotationItemResult[];
        summary: ParseQuotationDocumentResult['summary'];
    }> {
        const cleanVendor = vendorCode?.trim() || null;
        const vendorProducts = cleanVendor
            ? await this.loadVendorProducts(cleanVendor)
            : [];
        const vendorProductIds = new Set(vendorProducts.map((p) => Number(p.ID)));

        const rawItems: RawOcrQuotationItem[] = (items || []).map((item, idx) => ({
            line_no: String(idx + 1),
            raw_sku: item.raw_sku ?? null,
            raw_name: item.raw_name,
            unit_code: item.unit_code ?? null,
            unit_price: item.unit_price ?? null,
        }));

        const matched = await this.matchExtractedItems(
            rawItems,
            'Bt.',
            vendorProducts,
            vendorProductIds,
            cleanVendor,
        );

        return {
            items: matched,
            summary: this.buildSummary(matched),
        };
    }

    async loadVendorProducts(vendorCode: string): Promise<Product[]> {
        const trimmed = vendorCode.trim();
        if (!trimmed) return [];

        const priceRows = await this.productPriceRepo
            .createQueryBuilder('pp')
            .select('DISTINCT pp.PRODUCT_ID', 'productId')
            .where('pp.VENDOR_CODE = :vendorCode', { vendorCode: trimmed })
            .getRawMany<{ productId: string | number }>();

        const priceProductIds = priceRows
            .map((r) => Number(r.productId))
            .filter((id) => Number.isFinite(id) && id > 0);

        const qb = this.productRepo
            .createQueryBuilder('p')
            .where('p.STATUS = :active', { active: ProductStatus.ACTIVE });

        if (priceProductIds.length > 0) {
            qb.andWhere(
                '(p.DEFAULT_VENDOR_CODE = :vendorCode OR p.ID IN (:...priceProductIds))',
                {
                    vendorCode: trimmed,
                    priceProductIds: priceProductIds.slice(0, 500),
                },
            );
        } else {
            qb.andWhere('p.DEFAULT_VENDOR_CODE = :vendorCode', {
                vendorCode: trimmed,
            });
        }

        return qb
            .orderBy('p.ID', 'DESC')
            .take(MAX_PROMPT_PRODUCTS)
            .getMany();
    }

    buildCatalogPromptAppendix(vendorCode: string, products: Product[]): string {
        const lines = products.slice(0, MAX_PROMPT_PRODUCTS).map((p) => {
            const sku = (p.SKU || '').replace(/\s+/g, ' ').trim();
            const name = (p.NAME || '').replace(/\s+/g, ' ').trim().slice(0, 120);
            const uom = (p.UNIT_CODE || 'Pce').trim();
            const price =
                p.LAST_PURCHASE_PRICE !== null && p.LAST_PURCHASE_PRICE !== undefined
                    ? Number(p.LAST_PURCHASE_PRICE).toFixed(2)
                    : '-';
            return `${p.ID} | ${sku} | ${name} | ${uom} | ${price}`;
        });

        return [
            `EXISTING SYSTEM PRODUCTS CATALOG (Vendor: ${vendorCode}, total ${lines.length} items):`,
            'ID | SKU | NAME | UOM | LAST_PRICE',
            ...lines,
        ].join('\n');
    }

    private async resolveVendor(
        inputVendorCode: string | null,
        rawVendorName?: string | null,
        rawTaxId?: string | null,
    ): Promise<ParseQuotationDocumentResult['suggestedVendor']> {
        if (inputVendorCode) {
            const existing = await this.vendorRepo.findOne({
                where: { VND_CODE: inputVendorCode },
            });
            return {
                code: inputVendorCode,
                name: existing?.VND_NAME?.trim() || rawVendorName?.trim() || '',
                taxNo: existing?.VND_TAXNO?.trim() || rawTaxId?.trim() || null,
                matchBy: 'INPUT',
            };
        }

        const cleanTax = (rawTaxId || '').replace(/\D/g, '');
        if (cleanTax.length >= 10) {
            const byTax = await this.vendorRepo
                .createQueryBuilder('v')
                .where('v.VND_TAXNO = :tax', { tax: cleanTax })
                .getOne();
            if (byTax) {
                return {
                    code: byTax.VND_CODE.trim(),
                    name: byTax.VND_NAME?.trim() || '',
                    taxNo: byTax.VND_TAXNO?.trim() || null,
                    matchBy: 'TAX_ID',
                };
            }
        }

        const cleanName = (rawVendorName || '').trim();
        if (cleanName.length >= 3) {
            const coreTokens = this.tokenize(cleanName).filter(
                (t) =>
                    !['co', 'ltd', 'company', 'limited', 'corp', 'inc', 'บริษัท', 'จำกัด', 'หจก', 'มหาชน'].includes(t),
            );
            const searchKey = coreTokens[0] || cleanName.slice(0, 20).toLowerCase();
            if (searchKey.length >= 2) {
                const candidates = await this.vendorRepo
                    .createQueryBuilder('v')
                    .where('LOWER(v.VND_NAME) LIKE :kw', { kw: `%${searchKey}%` })
                    .take(15)
                    .getMany();

                let best: { vendor: Vendors; score: number } | null = null;
                for (const v of candidates) {
                    const score = this.tokenOverlapScore(
                        cleanName,
                        v.VND_NAME || '',
                    );
                    if (!best || score > best.score) {
                        best = { vendor: v, score };
                    }
                }

                if (best && best.score >= 45) {
                    return {
                        code: best.vendor.VND_CODE.trim(),
                        name: best.vendor.VND_NAME?.trim() || '',
                        taxNo: best.vendor.VND_TAXNO?.trim() || null,
                        matchBy: 'NAME',
                    };
                }
            }
        }

        return null;
    }

    private async matchExtractedItems(
        rawItems: RawOcrQuotationItem[],
        headerCurrency: string,
        vendorProducts: Product[],
        vendorProductIds: Set<number>,
        resolvedVendorCode: string | null,
    ): Promise<ParsedQuotationItemResult[]> {
        // Pre-fetch all AI-referenced product IDs in a single DB query to verify existence
        const aiReferencedIds = new Set<number>();
        for (const item of rawItems) {
            const primaryId = Number(item.matched_product_id);
            if (Number.isInteger(primaryId) && primaryId > 0) {
                aiReferencedIds.add(primaryId);
            }
            if (Array.isArray(item.alternative_product_ids)) {
                for (const alt of item.alternative_product_ids) {
                    const altId = Number(alt);
                    if (Number.isInteger(altId) && altId > 0) {
                        aiReferencedIds.add(altId);
                    }
                }
            }
        }

        const verifiedProductMap = new Map<number, Product>(
            vendorProducts.map((p) => [Number(p.ID), p]),
        );

        const missingIds = [...aiReferencedIds].filter(
            (id) => !verifiedProductMap.has(id),
        );
        if (missingIds.length > 0) {
            const fetched = await this.productRepo.find({
                where: { ID: In(missingIds) },
            });
            for (const p of fetched) {
                verifiedProductMap.set(Number(p.ID), p);
            }
        }

        const results: ParsedQuotationItemResult[] = [];
        for (let idx = 0; idx < rawItems.length; idx++) {
            const rawItem = rawItems[idx];
            const rawName = (rawItem.raw_name || '').trim();
            const rawSku = rawItem.raw_sku?.trim() || null;

            const dbCandidates = await this.findDbCandidates(
                rawSku,
                rawName,
                vendorProducts,
                vendorProductIds,
                resolvedVendorCode,
            );

            const aiPrimaryId = Number(rawItem.matched_product_id);
            const aiProduct =
                Number.isInteger(aiPrimaryId) && aiPrimaryId > 0
                    ? verifiedProductMap.get(aiPrimaryId) || null
                    : null;
            const aiConfidence = this.clampPercent(rawItem.match_confidence);

            // Build alternatives list (AI alternatives + DB candidates, deduped, max 3)
            const altMap = new Map<number, ProductMatchCandidate>();
            if (Array.isArray(rawItem.alternative_product_ids)) {
                for (const altRaw of rawItem.alternative_product_ids) {
                    const altId = Number(altRaw);
                    const prod = verifiedProductMap.get(altId);
                    if (prod && altId !== aiProduct?.ID) {
                        const scored = this.scoreProduct(
                            rawSku,
                            rawName,
                            prod,
                            vendorProductIds,
                            resolvedVendorCode,
                        );
                        altMap.set(altId, {
                            ...this.toCandidate(
                                prod,
                                Math.max(scored, 50),
                                vendorProductIds,
                                resolvedVendorCode,
                            ),
                        });
                    }
                }
            }
            for (const cand of dbCandidates) {
                if (!altMap.has(cand.productId)) {
                    altMap.set(cand.productId, cand);
                }
            }

            let finalProductId: number | null = null;
            let matchedProduct: ProductMatchCandidate | null = null;
            let status: ProductMatchStatus = 'NEW_ITEM';
            let confidence = 0;
            let source: 'AI' | 'DB' | 'NONE' = 'NONE';
            let reason = rawItem.match_reason?.trim() || '';

            if (aiProduct && aiConfidence >= 50) {
                const candidate = this.toCandidate(
                    aiProduct,
                    aiConfidence,
                    vendorProductIds,
                    resolvedVendorCode,
                );
                matchedProduct = candidate;
                confidence = aiConfidence;
                source = 'AI';
                if (aiConfidence >= 85) {
                    finalProductId = candidate.productId;
                    status = 'EXACT';
                } else {
                    finalProductId = candidate.productId;
                    status = 'LIKELY_MATCH';
                }
                if (!reason) {
                    reason = 'AI จับคู่จากฐานข้อมูลสินค้าของ Vendor';
                }
            } else if (dbCandidates.length > 0 && dbCandidates[0].score >= 50) {
                const top = dbCandidates[0];
                matchedProduct = top;
                confidence = top.score;
                source = 'DB';
                if (top.score >= 85) {
                    finalProductId = top.productId;
                    status = 'EXACT';
                    reason = top.isSameVendor
                        ? 'พบ SKU/ชื่อสินค้าตรงกันในระบบ (Vendor เดียวกัน)'
                        : 'พบ SKU/ชื่อสินค้าตรงกันในระบบ (ต่าง Vendor — ป้องกันเปิด Item ซ้ำ)';
                } else if (top.score >= 65) {
                    finalProductId = top.productId;
                    status = 'LIKELY_MATCH';
                    reason = top.isSameVendor
                        ? 'พบสินค้าใกล้เคียงในระบบ (Vendor เดียวกัน) — กรุณาตรวจสอบ'
                        : 'พบสินค้าใกล้เคียงในระบบ (ต่าง Vendor) — กรุณาตรวจสอบก่อนเปิด Item ใหม่';
                } else {
                    finalProductId = null;
                    status = 'POSSIBLE_DUPLICATE';
                    reason =
                        'อาจซ้ำกับสินค้าที่มีอยู่แล้วในระบบ — กรุณาตรวจสอบตัวเลือกที่แนะนำก่อนเปิด Item ใหม่';
                }
            } else {
                status = 'NEW_ITEM';
                confidence = dbCandidates[0]?.score ?? 0;
                source = 'NONE';
                reason =
                    reason || 'ไม่พบสินค้าที่ตรงกันในระบบ (อาจเป็น Item ใหม่)';
            }

            if (matchedProduct) {
                altMap.delete(matchedProduct.productId);
            }
            const alternatives = [...altMap.values()]
                .sort((a, b) => b.score - a.score)
                .slice(0, 3);

            const unitPriceNum = this.toPositiveNumber(rawItem.unit_price);
            const minQtyNum = Math.max(1, this.toPositiveNumber(rawItem.min_quantity) ?? 1);
            const leadTimeNum = Math.max(
                0,
                Math.floor(this.toNonNegativeNumber(rawItem.lead_time_days) ?? 0),
            );
            const unitCode =
                rawItem.unit_code?.trim() ||
                matchedProduct?.unitCode ||
                'Pce';

            results.push({
                line_no: rawItem.line_no?.toString() || String(idx + 1),
                raw_sku: rawSku,
                raw_name: rawName,
                UNIT_CODE: unitCode.slice(0, 20),
                UNIT_PRICE: unitPriceNum !== null ? Number(unitPriceNum.toFixed(4)) : null,
                CURRENCY_CODE: this.normalizeCurrency(
                    rawItem.currency_code || headerCurrency,
                ),
                MIN_QUANTITY: minQtyNum,
                LEAD_TIME_DAYS: leadTimeNum,
                REMARKS: rawItem.remarks?.trim()?.slice(0, 255) || null,
                PRODUCT_ID: finalProductId,
                match: {
                    status,
                    confidence,
                    source,
                    reason,
                    matchedProduct,
                    alternatives,
                },
            });
        }

        return results;
    }

    private async findDbCandidates(
        rawSku: string | null,
        rawName: string,
        vendorProducts: Product[],
        vendorProductIds: Set<number>,
        resolvedVendorCode: string | null,
    ): Promise<ProductMatchCandidate[]> {
        const pool = new Map<number, Product>();
        for (const p of vendorProducts) {
            pool.set(Number(p.ID), p);
        }

        // Cross-vendor DB query using SKU and distinctive tokens (prevents cross-vendor duplicates)
        const keywords = this.extractSearchKeywords(rawSku, rawName);
        if (rawSku || keywords.length > 0) {
            const qb = this.productRepo
                .createQueryBuilder('p')
                .where('p.STATUS = :active', { active: ProductStatus.ACTIVE });

            const conditions: string[] = [];
            const params: Record<string, unknown> = {};

            if (rawSku && rawSku.length >= 2) {
                conditions.push('LOWER(p.SKU) LIKE :skuKw');
                conditions.push('LOWER(p.NAME) LIKE :skuKw');
                params.skuKw = `%${rawSku.toLowerCase()}%`;
            }

            keywords.slice(0, 4).forEach((kw, idx) => {
                const paramKey = `kw${idx}`;
                conditions.push(`LOWER(p.NAME) LIKE :${paramKey}`);
                conditions.push(`LOWER(p.SKU) LIKE :${paramKey}`);
                params[paramKey] = `%${kw}%`;
            });

            if (conditions.length > 0) {
                qb.andWhere(`(${conditions.join(' OR ')})`, params);
                const found = await qb.take(40).getMany();
                for (const p of found) {
                    pool.set(Number(p.ID), p);
                }
            }
        }

        const scored: ProductMatchCandidate[] = [];
        for (const prod of pool.values()) {
            const score = this.scoreProduct(
                rawSku,
                rawName,
                prod,
                vendorProductIds,
                resolvedVendorCode,
            );
            if (score >= 25) {
                scored.push(
                    this.toCandidate(
                        prod,
                        score,
                        vendorProductIds,
                        resolvedVendorCode,
                    ),
                );
            }
        }

        return scored.sort((a, b) => b.score - a.score).slice(0, 5);
    }

    scoreProduct(
        rawSku: string | null,
        rawName: string,
        product: Product,
        vendorProductIds: Set<number>,
        resolvedVendorCode: string | null,
    ): number {
        const normRawSku = this.normalizeCode(rawSku || '');
        const normProdSku = this.normalizeCode(product.SKU || '');
        const prodText = `${product.SKU || ''} ${product.NAME || ''} ${product.DESCRIPTION || ''}`;
        const rawText = `${rawSku || ''} ${rawName || ''}`;

        let score = 0;

        // 1. SKU exact / strong partial match
        if (normRawSku && normProdSku) {
            if (normRawSku === normProdSku) {
                score = Math.max(score, 96);
            } else if (
                normRawSku.length >= 4 &&
                (normProdSku.includes(normRawSku) || normRawSku.includes(normProdSku))
            ) {
                score = Math.max(score, 78);
            }
        }

        // 2. Check if product SKU appears inside raw description
        if (
            normProdSku.length >= 4 &&
            this.normalizeCode(rawName).includes(normProdSku)
        ) {
            score = Math.max(score, 88);
        }

        // 3. Token overlap + alphanumeric spec/model token match
        const overlap = this.tokenOverlapScore(rawText, prodText);
        const rawSpecTokens = this.tokenize(rawText).filter((t) => /\d/.test(t) && t.length >= 2);
        const prodSpecTokens = new Set(
            this.tokenize(prodText).filter((t) => /\d/.test(t) && t.length >= 2),
        );
        let specBonus = 0;
        if (rawSpecTokens.length > 0 && prodSpecTokens.size > 0) {
            const matchedSpecs = rawSpecTokens.filter((t) => prodSpecTokens.has(t)).length;
            specBonus = Math.round((matchedSpecs / rawSpecTokens.length) * 25);
        }

        score = Math.max(score, Math.min(92, overlap + specBonus));

        // 4. Same-vendor boost
        const isSameVendor =
            vendorProductIds.has(Number(product.ID)) ||
            (Boolean(resolvedVendorCode) &&
                product.DEFAULT_VENDOR_CODE?.trim() === resolvedVendorCode);
        if (isSameVendor && score >= 30) {
            score = Math.min(99, score + 6);
        }

        return Math.round(score);
    }

    private toCandidate(
        product: Product,
        score: number,
        vendorProductIds: Set<number>,
        resolvedVendorCode: string | null,
    ): ProductMatchCandidate {
        const isSameVendor =
            vendorProductIds.has(Number(product.ID)) ||
            (Boolean(resolvedVendorCode) &&
                product.DEFAULT_VENDOR_CODE?.trim() === resolvedVendorCode);
        return {
            productId: Number(product.ID),
            sku: product.SKU,
            name: product.NAME,
            unitCode: product.UNIT_CODE || 'Pce',
            defaultVendorCode: product.DEFAULT_VENDOR_CODE ?? null,
            lastPurchasePrice: product.LAST_PURCHASE_PRICE ?? null,
            score: Math.round(score),
            isSameVendor,
        };
    }

    private extractSearchKeywords(rawSku: string | null, rawName: string): string[] {
        const tokens = this.tokenize(`${rawSku || ''} ${rawName}`);
        // Prioritize alphanumeric spec/part tokens first, then longer tokens
        return tokens
            .filter((t) => t.length >= 2 && !STOP_TOKENS.has(t))
            .sort((a, b) => {
                const aHasDigit = /\d/.test(a) ? 1 : 0;
                const bHasDigit = /\d/.test(b) ? 1 : 0;
                if (aHasDigit !== bHasDigit) return bHasDigit - aHasDigit;
                return b.length - a.length;
            });
    }

    private tokenize(text: string): string[] {
        const matches = (text || '')
            .toLowerCase()
            .match(/[a-z0-9\u0E00-\u0E7F]+(?:[-./][a-z0-9]+)*/g);
        if (!matches) return [];
        return [...new Set(matches.filter((t) => t.length >= 2))];
    }

    private tokenOverlapScore(a: string, b: string): number {
        const setA = new Set(this.tokenize(a).filter((t) => !STOP_TOKENS.has(t)));
        const setB = new Set(this.tokenize(b).filter((t) => !STOP_TOKENS.has(t)));
        if (setA.size === 0 || setB.size === 0) return 0;

        let intersection = 0;
        for (const t of setA) {
            if (setB.has(t)) intersection++;
        }
        // Dice coefficient (0-100)
        return Math.round((2 * intersection * 100) / (setA.size + setB.size));
    }

    private normalizeCode(val: string): string {
        return (val || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    }

    private normalizeCurrency(raw?: string | null): string {
        const val = (raw || '').trim().toUpperCase();
        if (!val || val === 'THB' || val === 'BAHT' || val === 'BT.' || val === 'BT' || val === '฿' || val === 'บาท') {
            return 'Bt.';
        }
        if (val === 'USD' || val === 'US$' || val === '$') return 'USD';
        if (val === 'JPY' || val === '¥' || val === 'YEN') return 'JPY';
        if (val === 'EUR' || val === '€') return 'EUR';
        if (val === 'SGD' || val === 'S$') return 'SGD';
        return raw!.trim().slice(0, 10);
    }

    private normalizeDate(raw?: string | null): string | null {
        const val = (raw || '').trim();
        if (!val) return null;
        const m = val.match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (!m) return null;
        let year = Number(m[1]);
        if (year > 2400) year -= 543; // Buddhist Era fallback
        return `${String(year).padStart(4, '0')}-${m[2]}-${m[3]}`;
    }

    private toPositiveNumber(val: unknown): number | null {
        if (val === null || val === undefined || val === '') return null;
        const num = Number(String(val).replace(/,/g, '').trim());
        return Number.isFinite(num) && num > 0 ? num : null;
    }

    private toNonNegativeNumber(val: unknown): number | null {
        if (val === null || val === undefined || val === '') return null;
        const num = Number(String(val).replace(/,/g, '').trim());
        return Number.isFinite(num) && num >= 0 ? num : null;
    }

    private clampPercent(val: unknown): number {
        const num = Number(val);
        if (!Number.isFinite(num)) return 0;
        return Math.max(0, Math.min(100, Math.round(num)));
    }

    private decodeFilename(name: string): string {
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

    private buildSummary(
        items: ParsedQuotationItemResult[],
    ): ParseQuotationDocumentResult['summary'] {
        let autoMatched = 0;
        let needsReview = 0;
        let potentialNew = 0;
        for (const item of items) {
            if (item.match.status === 'EXACT') {
                autoMatched++;
            } else if (
                item.match.status === 'LIKELY_MATCH' ||
                item.match.status === 'POSSIBLE_DUPLICATE'
            ) {
                needsReview++;
            } else {
                potentialNew++;
            }
        }
        return {
            totalItems: items.length,
            autoMatched,
            needsReview,
            potentialNew,
        };
    }
}
