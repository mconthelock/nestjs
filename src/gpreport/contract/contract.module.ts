import { Module } from '@nestjs/common';
import { PartiesModule } from './parties/parties.module';
import { CategoriesModule } from './categories/categories.module';

@Module({
    imports: [PartiesModule, CategoriesModule],
})
export class ContractModule {}
