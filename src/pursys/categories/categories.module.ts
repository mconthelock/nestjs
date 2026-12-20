import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Category } from 'src/common/Entities/pursys/table/CATEGORIES.entity';
import { CategoryAttribute } from 'src/common/Entities/pursys/table/CATEGORY_ATTRIBUTES.entity';
import { CategoriesService } from './categories.service';
import { CategoryAttributesService } from './category-attributes.service';
import { OptionFunctionRegistryService } from './option-function-registry.service';
import { CategoriesController } from './categories.controller';
import { CategoryAttributesController } from './category-attributes.controller';

@Module({
    imports: [TypeOrmModule.forFeature([Category, CategoryAttribute], 'mitsuConnection')],
    controllers: [CategoryAttributesController, CategoriesController],
    providers: [
        OptionFunctionRegistryService,
        CategoriesService,
        CategoryAttributesService,
    ],
    exports: [
        OptionFunctionRegistryService,
        CategoriesService,
        CategoryAttributesService,
    ],
})
export class CategoriesModule {}
