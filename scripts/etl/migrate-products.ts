import 'reflect-metadata';
import * as fs from 'fs';
import * as path from 'path';
import * as ExcelJS from 'exceljs';
import { AppDataSource } from '../../src/common/databases/data-source';
import {
    RawLegacyRow,
    TransformedProduct,
    transformLegacyRow,
} from './transform';

interface CliOptions {
    file: string;
    dryRun: boolean;
    limit: number | null;
    batchSize: number;
    exceptionsPath: string;
}

function parseArgs(argv: string[]): CliOptions {
    const opts: CliOptions = {
        file: path.resolve(__dirname, '../../../procurement/design/procurement_products.xlsx'),
        dryRun: false,
        limit: null,
        batchSize: 500,
        exceptionsPath: path.resolve(__dirname, '../../tmp/etl-unmatched-products.csv'),
    };

    for (const arg of argv) {
        if (arg === '--dry-run') opts.dryRun = true;
        else if (arg.startsWith('--file=')) opts.file = path.resolve(arg.slice(7));
        else if (arg.startsWith('--limit=')) opts.limit = parseInt(arg.slice(8), 10) || null;
        else if (arg.startsWith('--batch-size=')) opts.batchSize = Math.max(1, parseInt(arg.slice(13), 10) || 500);
        else if (arg.startsWith('--exceptions=')) opts.exceptionsPath = path.resolve(arg.slice(13));
    }

    return opts;
}

function csvEscape(val: unknown): string {
    const str = String(val ?? '');
    if (/[",\r\n]/.test(str)) {
        return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
}

async function loadCategoryMap(): Promise<Map<string, number>> {
    const rows: Array<{ CATEGORY_ID: number; CATEGORY_NAME: string }> =
        await AppDataSource.query(`SELECT CATEGORY_ID, CATEGORY_NAME FROM CATEGORIES`);
    const map = new Map<string, number>();
    for (const r of rows) {
        map.set(String(r.CATEGORY_NAME).trim().toLowerCase(), Number(r.CATEGORY_ID));
    }
    return map;
}

async function flushBatch(
    batch: TransformedProduct[],
    categoryMap: Map<string, number>,
): Promise<{ upsertedProducts: number; seededPrices: number }> {
    if (!batch.length) return { upsertedProducts: 0, seededPrices: 0 };

    // Deduplicate by SKU within the same batch (last row wins)
    const dedupMap = new Map<string, TransformedProduct>();
    for (const item of batch) {
        dedupMap.set(item.sku, item);
    }
    const items = Array.from(dedupMap.values());

    const placeholders: string[] = [];
    const params: unknown[] = [];

    for (const item of items) {
        const categoryId = item.categoryName
            ? (categoryMap.get(item.categoryName.toLowerCase()) ?? null)
            : null;
        placeholders.push('(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
        params.push(
            item.sku,
            item.name,
            item.description,
            item.unitCode,
            item.productType,
            item.status,
            categoryId,
            item.defaultVendorCode,
            item.legacyPrice ?? 0,
            item.currencyCode,
            item.legacyPrice ? new Date().toISOString().slice(0, 10) : null,
            JSON.stringify(item.extraAttributes),
        );
    }

    await AppDataSource.query(
        `INSERT INTO PRODUCTS
            (SKU, NAME, DESCRIPTION, UNIT_CODE, PRODUCT_TYPE, STATUS, CATEGORY_ID,
             DEFAULT_VENDOR_CODE, LAST_PURCHASE_PRICE, LAST_PURCHASE_CURRENCY,
             LAST_PURCHASE_DATE, EXTRA_ATTRIBUTES)
         VALUES ${placeholders.join(',')}
         ON DUPLICATE KEY UPDATE
            NAME = VALUES(NAME),
            DESCRIPTION = VALUES(DESCRIPTION),
            UNIT_CODE = VALUES(UNIT_CODE),
            PRODUCT_TYPE = VALUES(PRODUCT_TYPE),
            STATUS = VALUES(STATUS),
            CATEGORY_ID = VALUES(CATEGORY_ID),
            DEFAULT_VENDOR_CODE = VALUES(DEFAULT_VENDOR_CODE),
            EXTRA_ATTRIBUTES = VALUES(EXTRA_ATTRIBUTES)`,
        params,
    );

    // Seed initial PRODUCT_PRICES from legacy NPRICE for items with price > 0 & vendor
    const pricedItems = items.filter(
        (i) => i.legacyPrice !== null && i.legacyPrice > 0 && i.defaultVendorCode,
    );
    let seededPrices = 0;

    if (pricedItems.length > 0) {
        const skus = pricedItems.map((i) => i.sku);
        const prodRows: Array<{ ID: number; SKU: string }> = await AppDataSource.query(
            `SELECT ID, SKU FROM PRODUCTS WHERE SKU IN (?)`,
            [skus],
        );
        const skuToId = new Map(prodRows.map((r) => [r.SKU, Number(r.ID)]));
        const today = new Date().toISOString().slice(0, 10);
        const validTo = '2099-12-31';

        for (const item of pricedItems) {
            const productId = skuToId.get(item.sku);
            if (!productId) continue;

            const existing = await AppDataSource.query(
                `SELECT ID FROM PRODUCT_PRICES
                 WHERE PRODUCT_ID = ? AND VENDOR_CODE = ? AND IS_ACTIVE = 1
                 LIMIT 1`,
                [productId, item.defaultVendorCode],
            );
            if (existing.length > 0) continue;

            await AppDataSource.query(
                `INSERT INTO PRODUCT_PRICES
                    (PRODUCT_ID, VENDOR_CODE, QUOTATION_ITEM_ID, UNIT_CODE, UNIT_PRICE,
                     CURRENCY_CODE, MIN_QUANTITY, VALID_FROM, VALID_TO, IS_ACTIVE, IS_PREFERRED_VENDOR)
                 VALUES (?, ?, NULL, ?, ?, ?, 1, ?, ?, 1, 1)`,
                [
                    productId,
                    item.defaultVendorCode,
                    item.unitCode,
                    item.legacyPrice,
                    item.currencyCode,
                    today,
                    validTo,
                ],
            );
            seededPrices++;
        }
    }

    return { upsertedProducts: items.length, seededPrices };
}

async function run() {
    const opts = parseArgs(process.argv.slice(2));
    if (!fs.existsSync(opts.file)) {
        throw new Error(`Input file not found: ${opts.file}`);
    }

    fs.mkdirSync(path.dirname(opts.exceptionsPath), { recursive: true });
    const exceptionStream = fs.createWriteStream(opts.exceptionsPath, { encoding: 'utf8' });
    exceptionStream.write('ROW_NO,SKU,NAME,EXPENSE_TYPE,CATALOG_ID,PRODUCT_TYPE\n');

    let categoryMap = new Map<string, number>();
    if (!opts.dryRun) {
        await AppDataSource.initialize();
        categoryMap = await loadCategoryMap();
    }

    const stats = {
        rowsRead: 0,
        transformed: 0,
        skippedInvalid: 0,
        unmatchedCount: 0,
        upsertedProducts: 0,
        seededPrices: 0,
        errors: 0,
        byType: { GOODS: 0, SERVICE: 0, RENTAL: 0 } as Record<string, number>,
        byCategory: {} as Record<string, number>,
    };

    const batch: TransformedProduct[] = [];
    const reader = new ExcelJS.stream.xlsx.WorkbookReader(opts.file, {});
    let headers: string[] = [];

    try {
        for await (const worksheet of reader) {
            for await (const row of worksheet) {
                const rawValues = Array.isArray(row.values) ? row.values : [];
                if (headers.length === 0) {
                    headers = rawValues.slice(1).map((h) => String(h ?? '').trim());
                    continue;
                }

                stats.rowsRead++;
                if (opts.limit && stats.rowsRead > opts.limit) {
                    break;
                }

                const record: RawLegacyRow = {};
                for (let i = 0; i < headers.length; i++) {
                    const key = headers[i];
                    if (key) {
                        (record as Record<string, unknown>)[key] = rawValues[i + 1];
                    }
                }

                const transformed = transformLegacyRow(record);
                if (!transformed) {
                    stats.skippedInvalid++;
                    continue;
                }

                stats.transformed++;
                stats.byType[transformed.productType] =
                    (stats.byType[transformed.productType] ?? 0) + 1;

                const catKey = transformed.categoryName ?? 'UNMATCHED';
                stats.byCategory[catKey] = (stats.byCategory[catKey] ?? 0) + 1;

                if (!transformed.categoryName) {
                    stats.unmatchedCount++;
                    const legacy = (transformed.extraAttributes.legacy_tracking ??
                        {}) as Record<string, unknown>;
                    exceptionStream.write(
                        [
                            stats.rowsRead,
                            transformed.sku,
                            transformed.name,
                            legacy.expense_type ?? '',
                            legacy.catalog_id ?? '',
                            transformed.productType,
                        ]
                            .map(csvEscape)
                            .join(',') + '\n',
                    );
                }

                if (!opts.dryRun) {
                    batch.push(transformed);
                    if (batch.length >= opts.batchSize) {
                        try {
                            const res = await flushBatch(batch.splice(0, batch.length), categoryMap);
                            stats.upsertedProducts += res.upsertedProducts;
                            stats.seededPrices += res.seededPrices;
                        } catch (err: any) {
                            stats.errors++;
                            console.error(`Batch error at row ${stats.rowsRead}: ${err?.message}`);
                        }
                    }
                }
            }
            break;
        }

        if (!opts.dryRun && batch.length > 0) {
            const res = await flushBatch(batch.splice(0, batch.length), categoryMap);
            stats.upsertedProducts += res.upsertedProducts;
            stats.seededPrices += res.seededPrices;
        }
    } finally {
        exceptionStream.end();
        if (!opts.dryRun && AppDataSource.isInitialized) {
            await AppDataSource.destroy();
        }
    }

    const sortedCategories = Object.entries(stats.byCategory).sort((a, b) => b[1] - a[1]);

    console.log('\n================ ETL RECONCILIATION SUMMARY ================');
    console.log(`Mode               : ${opts.dryRun ? 'DRY-RUN (no DB writes)' : 'LIVE LOAD'}`);
    console.log(`Source File        : ${opts.file}`);
    console.log(`Rows Read          : ${stats.rowsRead}`);
    console.log(`Transformed        : ${stats.transformed}`);
    console.log(`Skipped (Invalid)  : ${stats.skippedInvalid}`);
    console.log(`Unmatched Category : ${stats.unmatchedCount} (logged to ${opts.exceptionsPath})`);
    if (!opts.dryRun) {
        console.log(`Products Upserted  : ${stats.upsertedProducts}`);
        console.log(`Prices Seeded      : ${stats.seededPrices}`);
        console.log(`Batch Errors       : ${stats.errors}`);
    }
    console.log('Product Types      :', JSON.stringify(stats.byType));
    console.log('Category Breakdown :');
    for (const [cat, count] of sortedCategories) {
        console.log(`  - ${cat}: ${count}`);
    }
    console.log('============================================================\n');
}

run().catch((err) => {
    console.error('ETL failed:', err);
    process.exit(1);
});
