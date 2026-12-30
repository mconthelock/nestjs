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
import { OrdersModule } from './orders/orders.module';
import { VendorUsersModule } from './vendor-users/vendor-users.module';
import { ReceivingModule } from './receiving/receiving.module';
import { ClaimsModule } from './claims/claims.module';
import { DebitNotesModule } from './debit-notes/debit-notes.module';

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
        OrdersModule,
        VendorUsersModule,
        ReceivingModule,
        ClaimsModule,
        DebitNotesModule,
    ],
})
export class PursysModule {}
