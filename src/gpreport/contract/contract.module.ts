import { Module } from '@nestjs/common';
import { PartiesModule } from './parties/parties.module';
import { CategoriesModule } from './categories/categories.module';
import { RecordsModule } from './records/records.module';

@Module({
    imports: [PartiesModule, CategoriesModule, RecordsModule],
})
export class ContractModule {}
