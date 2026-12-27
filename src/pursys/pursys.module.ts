import { Module } from '@nestjs/common';
import { PurVendorsCodeModule } from './pur_vendors_code/pur_vendors_code.module';
import { PurVendorsModule } from './pur_vendors/pur_vendors.module';
import { PurVendorsAttfileModule } from './pur_vendors_attfile/pur_vendors_attfile.module';
import { PurVendorsAddressModule } from './pur_vendors_address/pur_vendors_address.module';
import { ProductsModule } from './products/products.module';
import { CategoriesModule } from './categories/categories.module';
import { QuotationsModule } from './quotations/quotations.module';
import { CurrencyModule } from './currency/currency.module';
import { TermcodeModule } from './termcode/termcode.module';
import { VendorsModule } from './vendors/vendors.module';
import { StocksModule } from './stocks/stocks.module';
import { WarehousesModule } from './warehouses/warehouses.module';
import { BudgetModule } from './budget/budget.module';
import { PurchaseRequisitionsModule } from './purchase-requisitions/purchase-requisitions.module';

@Module({
    imports: [
        PurVendorsModule,
        PurVendorsCodeModule,
        PurVendorsAttfileModule,
        PurVendorsAddressModule,
        ProductsModule,
        CategoriesModule,
        QuotationsModule,
        CurrencyModule,
        TermcodeModule,
        VendorsModule,
        StocksModule,
        WarehousesModule,
        BudgetModule,
        PurchaseRequisitionsModule,
    ],
})
export class PursysModule {}
