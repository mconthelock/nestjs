import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Product } from 'src/common/Entities/pursys/table/PRODUCTS.entity';
import { ProductsService } from './products.service';
import { ExtraAttributesValidatorService } from './extra-attributes-validator.service';
import { ProductsController } from './products.controller';
import { CategoriesModule } from '../categories/categories.module';

@Module({
    imports: [TypeOrmModule.forFeature([Product], 'mitsuConnection'), CategoriesModule],
    controllers: [ProductsController],
    providers: [ProductsService, ExtraAttributesValidatorService],
    exports: [ProductsService, ExtraAttributesValidatorService],
})
export class ProductsModule {}
