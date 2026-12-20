import { IsEnum } from 'class-validator';
import { ProductStatus } from 'src/common/Entities/pursys/table/PRODUCTS.entity';

export class UpdateProductStatusDto {
    @IsEnum(ProductStatus)
    STATUS: ProductStatus;
}
