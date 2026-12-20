import {
    ProductTypeCode,
    RENTAL_KEYWORDS,
    SERVICE_KEYWORDS,
    TAXONOMY_RULES,
} from './rules';

export interface RawLegacyRow {
    SPRODCODE?: unknown;
    SPRODID?: unknown;
    SEPRODNAME?: unknown;
    STPRODNAME?: unknown;
    SEPRODNAMEN?: unknown;
    SEDESC?: unknown;
    STDESC?: unknown;
    SUNITCODE?: unknown;
    SVENDCODE?: unknown;
    SCURCODE?: unknown;
    NPRICE?: unknown;
    CSTATUS?: unknown;
    SEXPTYPE?: unknown;
    SEXPDESC?: unknown;
    SCATTYPE?: unknown;
    SCATID?: unknown;
    SACCOUNTCODE?: unknown;
    SACCCODE?: unknown;
    SCATACC?: unknown;
    SDRAWNUM?: unknown;
    SMODEL?: unknown;
    HAZARDNO?: unknown;
    HAZARDSTATUS?: unknown;
}

export interface TransformedProduct {
    sku: string;
    name: string;
    description: string | null;
    unitCode: string;
    productType: ProductTypeCode;
    status: 'ACTIVE' | 'INACTIVE' | 'DISCONTINUED';
    defaultVendorCode: string | null;
    currencyCode: string;
    legacyPrice: number | null;
    categoryName: string | null;
    parentCategoryName: string | null;
    extraAttributes: Record<string, unknown>;
}

/**
 * Stage 1: Trim whitespace, strip ASCII control chars, collapse repeated spaces.
 */
export function cleanText(value: unknown): string {
    if (value === null || value === undefined) return '';
    return String(value)
        .replace(/[\u0000-\u001F\u007F]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

/**
 * Stage 1: Classify RENTAL / SERVICE / GOODS using configurable keyword rules.
 */
export function classifyProductType(text: string): ProductTypeCode {
    for (const re of RENTAL_KEYWORDS) {
        if (re.test(text)) return 'RENTAL';
    }
    for (const re of SERVICE_KEYWORDS) {
        if (re.test(text)) return 'SERVICE';
    }
    return 'GOODS';
}

/**
 * Stage 2: Map SKU text to the 11 root + initial sub-categories via regex ruleset.
 */
export function classifyTaxonomy(text: string): {
    categoryName: string | null;
    parentCategoryName: string | null;
    suggestedType?: ProductTypeCode;
} {
    for (const rule of TAXONOMY_RULES) {
        if (rule.pattern.test(text)) {
            return {
                categoryName: rule.categoryName,
                parentCategoryName: rule.parentName ?? null,
                suggestedType: rule.productType,
            };
        }
    }
    return { categoryName: null, parentCategoryName: null };
}

export function transformLegacyRow(row: RawLegacyRow): TransformedProduct | null {
    const sku = cleanText(row.SPRODCODE) || cleanText(row.SPRODID);
    const name =
        cleanText(row.SEPRODNAME) ||
        cleanText(row.STPRODNAME) ||
        cleanText(row.SEPRODNAMEN);

    if (!sku || !name) {
        return null;
    }

    const description =
        cleanText(row.SEDESC) || cleanText(row.STDESC) || null;
    const unitCode = (cleanText(row.SUNITCODE) || 'Pce').slice(0, 20);
    const defaultVendorCode = cleanText(row.SVENDCODE).slice(0, 50) || null;
    const currencyCode = (cleanText(row.SCURCODE) || 'Bt.').slice(0, 10);

    const rawStatus = cleanText(row.CSTATUS).toUpperCase();
    const status: 'ACTIVE' | 'INACTIVE' | 'DISCONTINUED' =
        rawStatus === '0' || rawStatus === 'N' || rawStatus === 'I'
            ? 'INACTIVE'
            : 'ACTIVE';

    const rawPrice = Number(row.NPRICE);
    const legacyPrice =
        Number.isFinite(rawPrice) && rawPrice > 0
            ? Number(rawPrice.toFixed(4))
            : null;

    const searchCorpus = `${name} ${description ?? ''}`;
    const taxonomy = classifyTaxonomy(searchCorpus);
    const productType = taxonomy.suggestedType ?? classifyProductType(searchCorpus);

    const accountCode =
        cleanText(row.SACCOUNTCODE) ||
        cleanText(row.SACCCODE) ||
        cleanText(row.SCATACC) ||
        undefined;

    const extraAttributes: Record<string, unknown> = {
        legacy_tracking: {
            expense_type: cleanText(row.SEXPTYPE) || undefined,
            expense_desc: cleanText(row.SEXPDESC) || undefined,
            category_type: cleanText(row.SCATTYPE) || undefined,
            catalog_id: cleanText(row.SCATID) || undefined,
            account_code: accountCode,
        },
    };

    const drawingNo = cleanText(row.SDRAWNUM);
    if (drawingNo) extraAttributes.drawing_no = drawingNo;
    const model = cleanText(row.SMODEL);
    if (model) extraAttributes.model = model;
    const hazardNo = cleanText(row.HAZARDNO);
    if (hazardNo) extraAttributes.hazard_no = hazardNo;
    const hazardStatus = cleanText(row.HAZARDSTATUS);
    if (hazardStatus) extraAttributes.hazard_status = hazardStatus;

    return {
        sku: sku.slice(0, 100),
        name: name.slice(0, 255),
        description,
        unitCode,
        productType,
        status,
        defaultVendorCode,
        currencyCode,
        legacyPrice,
        categoryName: taxonomy.categoryName,
        parentCategoryName: taxonomy.parentCategoryName,
        extraAttributes,
    };
}
