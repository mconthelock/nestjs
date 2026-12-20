import { Injectable, NotFoundException } from '@nestjs/common';
import { ProductPrice } from 'src/common/Entities/pursys/table/PRODUCT_PRICES.entity';
import { ProductPriceHistory } from 'src/common/Entities/pursys/table/PRODUCT_PRICE_HISTORY.entity';
import { ProductPricesRepository } from './product-prices.repository';
import { ResolvePriceDto } from './dto/resolve-price.dto';
import { SetPreferredVendorDto } from './dto/set-preferred-vendor.dto';

export interface ResolvedPriceResult {
    priceId: number;
    productId: number;
    vendorCode: string;
    quotationItemId: number | null;
    unitCode: string;
    unitPrice: number;
    currencyCode: string;
    minQuantity: number;
    validFrom: string;
    validTo: string;
    isPreferredVendor: boolean;
    asOfDate: string;
    requestedQuantity: number;
}

@Injectable()
export class ProductPricesService {
    constructor(private readonly productPricesRepo: ProductPricesRepository) {}

    private getTodayIso(): string {
        return new Date().toISOString().slice(0, 10);
    }

    async listProductPrices(productId: number, activeOnly = false): Promise<ProductPrice[]> {
        await this.productPricesRepo.deactivateExpiredPrices(this.getTodayIso());
        return this.productPricesRepo.findByProduct(productId, activeOnly);
    }

    async listPriceHistory(productId: number): Promise<ProductPriceHistory[]> {
        return this.productPricesRepo.findHistoryByProduct(productId);
    }

    async setPreferredVendor(
        priceId: number,
        dto: SetPreferredVendorDto,
    ): Promise<ProductPrice> {
        const target = await this.productPricesRepo.findById(priceId);
        if (!target) {
            throw new NotFoundException(`ProductPrice #${priceId} not found`);
        }

        if (dto.IS_PREFERRED_VENDOR) {
            await this.productPricesRepo.clearPreferredVendorForProduct(target.PRODUCT_ID);
            target.IS_PREFERRED_VENDOR = true;
            await this.productPricesRepo.savePrice(target);

            if (dto.syncDefaultVendor !== false) {
                await this.productPricesRepo.syncProductDefaultVendor(
                    target.PRODUCT_ID,
                    target.VENDOR_CODE,
                );
            }
        } else {
            target.IS_PREFERRED_VENDOR = false;
            await this.productPricesRepo.savePrice(target);

            if (dto.syncDefaultVendor !== false) {
                await this.productPricesRepo.syncProductDefaultVendor(target.PRODUCT_ID, null);
            }
        }

        return (await this.productPricesRepo.findById(priceId)) ?? target;
    }

    async resolvePrice(dto: ResolvePriceDto): Promise<ResolvedPriceResult> {
        const asOfDate = dto.asOfDate ?? this.getTodayIso();
        await this.productPricesRepo.deactivateExpiredPrices(this.getTodayIso());

        const eligible = await this.productPricesRepo.findEligibleForResolution(
            dto.productId,
            dto.quantity,
            asOfDate,
            dto.vendorCode,
        );

        if (eligible.length === 0) {
            throw new NotFoundException(
                `No active price found for product #${dto.productId}` +
                    (dto.vendorCode ? ` (vendor '${dto.vendorCode}')` : '') +
                    ` with quantity >= ${dto.quantity} on ${asOfDate}`,
            );
        }

        // For each vendor, pick the highest qualifying MIN_QUANTITY <= quantity
        // (tie-break by lowest UNIT_PRICE, then newest ID).
        const bestByVendor = new Map<string, ProductPrice>();
        for (const candidate of eligible) {
            const current = bestByVendor.get(candidate.VENDOR_CODE);
            if (!current) {
                bestByVendor.set(candidate.VENDOR_CODE, candidate);
                continue;
            }
            const candTier = Number(candidate.MIN_QUANTITY);
            const currTier = Number(current.MIN_QUANTITY);
            if (
                candTier > currTier ||
                (candTier === currTier && Number(candidate.UNIT_PRICE) < Number(current.UNIT_PRICE)) ||
                (candTier === currTier &&
                    Number(candidate.UNIT_PRICE) === Number(current.UNIT_PRICE) &&
                    candidate.ID > current.ID)
            ) {
                bestByVendor.set(candidate.VENDOR_CODE, candidate);
            }
        }

        const vendorCandidates = Array.from(bestByVendor.values());

        // When vendorCode is omitted: prefer IS_PREFERRED_VENDOR = 1, then lowest UNIT_PRICE
        vendorCandidates.sort((a, b) => {
            const prefDiff = Number(Boolean(b.IS_PREFERRED_VENDOR)) - Number(Boolean(a.IS_PREFERRED_VENDOR));
            if (prefDiff !== 0) return prefDiff;
            const priceDiff = Number(a.UNIT_PRICE) - Number(b.UNIT_PRICE);
            if (priceDiff !== 0) return priceDiff;
            return b.ID - a.ID;
        });

        const winner = vendorCandidates[0];
        return {
            priceId: winner.ID,
            productId: winner.PRODUCT_ID,
            vendorCode: winner.VENDOR_CODE,
            quotationItemId: winner.QUOTATION_ITEM_ID ?? null,
            unitCode: winner.UNIT_CODE,
            unitPrice: Number(winner.UNIT_PRICE),
            currencyCode: winner.CURRENCY_CODE,
            minQuantity: Number(winner.MIN_QUANTITY),
            validFrom: winner.VALID_FROM,
            validTo: winner.VALID_TO,
            isPreferredVendor: Boolean(winner.IS_PREFERRED_VENDOR),
            asOfDate,
            requestedQuantity: dto.quantity,
        };
    }
}
