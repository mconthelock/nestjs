import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Quotation } from 'src/common/Entities/pursys/table/QUOTATIONS.entity';
import { QuotationItem } from 'src/common/Entities/pursys/table/QUOTATION_ITEMS.entity';
import { ProductPrice } from 'src/common/Entities/pursys/table/PRODUCT_PRICES.entity';
import { ProductPriceHistory } from 'src/common/Entities/pursys/table/PRODUCT_PRICE_HISTORY.entity';
import { Product } from 'src/common/Entities/pursys/table/PRODUCTS.entity';
import { QuotationsRepository } from './quotations.repository';
import { ProductPricesRepository } from './product-prices.repository';
import { PricingSyncService } from './pricing-sync.service';
import { QuotationsService } from './quotations.service';
import { ProductPricesService } from './product-prices.service';
import { QuotationsController } from './quotations.controller';
import { ProductPricesController } from './product-prices.controller';

@Module({
    imports: [
        TypeOrmModule.forFeature(
            [Quotation, QuotationItem, ProductPrice, ProductPriceHistory, Product],
            'mitsuConnection',
        ),
    ],
    controllers: [QuotationsController, ProductPricesController],
    providers: [
        QuotationsRepository,
        ProductPricesRepository,
        PricingSyncService,
        QuotationsService,
        ProductPricesService,
    ],
    exports: [QuotationsService, ProductPricesService, PricingSyncService],
})
export class QuotationsModule {}
