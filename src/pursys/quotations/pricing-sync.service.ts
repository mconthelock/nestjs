import { BadRequestException, Injectable } from '@nestjs/common';
import { Quotation } from 'src/common/Entities/pursys/table/QUOTATIONS.entity';
import { ProductPrice } from 'src/common/Entities/pursys/table/PRODUCT_PRICES.entity';
import { ProductPriceHistory } from 'src/common/Entities/pursys/table/PRODUCT_PRICE_HISTORY.entity';
import { ProductPricesRepository } from './product-prices.repository';

export interface PricingSyncResult {
    quotationId: number;
    syncedPrices: ProductPrice[];
    historyEntries: ProductPriceHistory[];
    deactivatedPriceIds: number[];
}

@Injectable()
export class PricingSyncService {
    constructor(private readonly productPricesRepo: ProductPricesRepository) {}

    async syncApprovedQuotation(
        quotation: Quotation,
        changedBy: string,
        changeReason?: string,
    ): Promise<PricingSyncResult> {
        const items = quotation.items ?? [];
        if (items.length === 0) {
            throw new BadRequestException(
                `Cannot approve Quotation #${quotation.ID} without at least one item`,
            );
        }

        const syncedPrices: ProductPrice[] = [];
        const historyEntries: ProductPriceHistory[] = [];
        const deactivatedPriceIds: number[] = [];

        // Track lowest MIN_QUANTITY item per product to sync PRODUCTS.LAST_PURCHASE_* cache
        const bestCacheByProduct = new Map<
            number,
            { minQty: number; unitPrice: number; currencyCode: string }
        >();

        for (const item of items) {
            const itemVendorCode = item.VENDOR_CODE?.trim() || quotation.VENDOR_CODE;
            const overlapping = await this.productPricesRepo.findOverlappingActive(
                item.PRODUCT_ID,
                itemVendorCode,
                Number(item.MIN_QUANTITY),
                quotation.VALID_FROM,
                quotation.VALID_TO,
            );

            const oldPrice = overlapping.length > 0 ? Number(overlapping[0].UNIT_PRICE) : null;
            const keepPreferred = overlapping.some((p) => Boolean(p.IS_PREFERRED_VENDOR));

            if (overlapping.length > 0) {
                const ids = overlapping.map((p) => p.ID);
                await this.productPricesRepo.deactivatePrices(ids);
                deactivatedPriceIds.push(...ids);
            }

            const newPrice = await this.productPricesRepo.savePrice({
                PRODUCT_ID: item.PRODUCT_ID,
                VENDOR_CODE: itemVendorCode,
                QUOTATION_ITEM_ID: item.ID,
                UNIT_CODE: item.UNIT_CODE,
                UNIT_PRICE: Number(item.UNIT_PRICE),
                CURRENCY_CODE: item.CURRENCY_CODE || 'Bt.',
                MIN_QUANTITY: Number(item.MIN_QUANTITY),
                VALID_FROM: quotation.VALID_FROM,
                VALID_TO: quotation.VALID_TO,
                IS_ACTIVE: true,
                IS_PREFERRED_VENDOR: keepPreferred,
            });
            syncedPrices.push(newPrice);

            const history = await this.productPricesRepo.insertHistory({
                PRODUCT_PRICE_ID: newPrice.ID,
                PRODUCT_ID: item.PRODUCT_ID,
                VENDOR_CODE: itemVendorCode,
                QUOTATION_ID: quotation.ID,
                OLD_PRICE: oldPrice,
                NEW_PRICE: Number(item.UNIT_PRICE),
                CURRENCY_CODE: item.CURRENCY_CODE || 'Bt.',
                CHANGE_REASON:
                    changeReason?.trim() || `Approved Quotation ${quotation.QUOTATION_NO}`,
                EFFECTIVE_DATE: quotation.VALID_FROM,
                CHANGED_BY: changedBy,
            });
            historyEntries.push(history);

            const minQty = Number(item.MIN_QUANTITY);
            const currentBest = bestCacheByProduct.get(item.PRODUCT_ID);
            if (!currentBest || minQty < currentBest.minQty) {
                bestCacheByProduct.set(item.PRODUCT_ID, {
                    minQty,
                    unitPrice: Number(item.UNIT_PRICE),
                    currencyCode: item.CURRENCY_CODE || 'Bt.',
                });
            }
        }

        // Sync PRODUCTS.LAST_PURCHASE_* cache for each affected product
        for (const [productId, cache] of bestCacheByProduct.entries()) {
            await this.productPricesRepo.syncProductPriceCache(
                productId,
                cache.unitPrice,
                cache.currencyCode,
                quotation.VALID_FROM,
            );
        }

        return {
            quotationId: quotation.ID,
            syncedPrices,
            historyEntries,
            deactivatedPriceIds,
        };
    }
}
