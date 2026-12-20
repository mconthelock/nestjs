import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, In } from 'typeorm';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { ProductPrice } from 'src/common/Entities/pursys/table/PRODUCT_PRICES.entity';
import { ProductPriceHistory } from 'src/common/Entities/pursys/table/PRODUCT_PRICE_HISTORY.entity';
import { Product } from 'src/common/Entities/pursys/table/PRODUCTS.entity';

@Injectable()
export class ProductPricesRepository extends BaseRepository {
    constructor(@InjectDataSource('mitsuConnection') ds: DataSource) {
        super(ds);
    }

    async findById(id: number): Promise<ProductPrice | null> {
        return this.getRepository(ProductPrice).findOne({
            where: { ID: id },
            relations: ['product', 'quotationItem', 'quotationItem.quotation'],
        });
    }

    async findByProduct(productId: number, activeOnly = false): Promise<ProductPrice[]> {
        const where: Record<string, any> = { PRODUCT_ID: productId };
        if (activeOnly) {
            where.IS_ACTIVE = true;
        }
        return this.getRepository(ProductPrice).find({
            where,
            relations: ['quotationItem', 'quotationItem.quotation'],
            order: { IS_PREFERRED_VENDOR: 'DESC', IS_ACTIVE: 'DESC', MIN_QUANTITY: 'ASC', ID: 'DESC' },
        });
    }

    async findOverlappingActive(
        productId: number,
        vendorCode: string,
        minQuantity: number,
        validFrom: string,
        validTo: string,
    ): Promise<ProductPrice[]> {
        return this.getRepository(ProductPrice)
            .createQueryBuilder('pp')
            .where('pp.PRODUCT_ID = :productId', { productId })
            .andWhere('pp.VENDOR_CODE = :vendorCode', { vendorCode })
            .andWhere('pp.MIN_QUANTITY = :minQuantity', { minQuantity })
            .andWhere('pp.IS_ACTIVE = 1')
            .andWhere('pp.VALID_FROM <= :validTo', { validTo })
            .andWhere('pp.VALID_TO >= :validFrom', { validFrom })
            .orderBy('pp.ID', 'DESC')
            .getMany();
    }

    async deactivatePrices(ids: number[]): Promise<void> {
        if (!ids.length) return;
        await this.getRepository(ProductPrice).update(
            { ID: In(ids) },
            { IS_ACTIVE: false },
        );
    }

    async savePrice(data: Partial<ProductPrice>): Promise<ProductPrice> {
        const repo = this.getRepository(ProductPrice);
        return repo.save(repo.create(data));
    }

    async insertHistory(data: Partial<ProductPriceHistory>): Promise<ProductPriceHistory> {
        const repo = this.getRepository(ProductPriceHistory);
        return repo.save(repo.create(data));
    }

    async findHistoryByProduct(productId: number): Promise<ProductPriceHistory[]> {
        return this.getRepository(ProductPriceHistory).find({
            where: { PRODUCT_ID: productId },
            order: { CHANGED_AT: 'DESC', ID: 'DESC' },
        });
    }

    async clearPreferredVendorForProduct(productId: number): Promise<void> {
        await this.getRepository(ProductPrice).update(
            { PRODUCT_ID: productId, IS_PREFERRED_VENDOR: true },
            { IS_PREFERRED_VENDOR: false },
        );
    }

    async syncProductPriceCache(
        productId: number,
        unitPrice: number,
        currencyCode: string,
        effectiveDate: string,
    ): Promise<void> {
        await this.getRepository(Product).update(
            { ID: productId },
            {
                LAST_PURCHASE_PRICE: unitPrice,
                LAST_PURCHASE_CURRENCY: currencyCode,
                LAST_PURCHASE_DATE: effectiveDate,
            },
        );
    }

    async syncProductDefaultVendor(
        productId: number,
        vendorCode: string | null,
    ): Promise<void> {
        await this.getRepository(Product).update(
            { ID: productId },
            { DEFAULT_VENDOR_CODE: vendorCode },
        );
    }

    async deactivateExpiredPrices(todayIso: string): Promise<number> {
        const result = await this.getRepository(ProductPrice)
            .createQueryBuilder()
            .update(ProductPrice)
            .set({ IS_ACTIVE: false })
            .where('IS_ACTIVE = 1')
            .andWhere('VALID_TO < :today', { today: todayIso })
            .execute();
        return result.affected ?? 0;
    }

    async findEligibleForResolution(
        productId: number,
        quantity: number,
        asOfDate: string,
        vendorCode?: string,
    ): Promise<ProductPrice[]> {
        const qb = this.getRepository(ProductPrice)
            .createQueryBuilder('pp')
            .leftJoinAndSelect('pp.quotationItem', 'qi')
            .leftJoinAndSelect('qi.quotation', 'q')
            .where('pp.PRODUCT_ID = :productId', { productId })
            .andWhere('pp.IS_ACTIVE = 1')
            .andWhere('pp.VALID_FROM <= :asOfDate', { asOfDate })
            .andWhere('pp.VALID_TO >= :asOfDate', { asOfDate })
            .andWhere('pp.MIN_QUANTITY <= :quantity', { quantity });

        if (vendorCode?.trim()) {
            qb.andWhere('pp.VENDOR_CODE = :vendorCode', {
                vendorCode: vendorCode.trim(),
            });
        }

        return qb.getMany();
    }
}
