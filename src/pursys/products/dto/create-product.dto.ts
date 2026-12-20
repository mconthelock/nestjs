import { Type } from 'class-transformer';
import {
    IsEnum,
    IsInt,
    IsNotEmpty,
    IsObject,
    IsOptional,
    IsString,
    MaxLength,
    Min,
} from 'class-validator';
import {
    ProductExtraAttributes,
    ProductStatus,
    ProductType,
} from 'src/common/Entities/pursys/table/PRODUCTS.entity';

export class CreateProductDto {
    @IsString()
    @IsNotEmpty({ message: 'SKU is required' })
    @MaxLength(100)
    SKU: string;

    @IsString()
    @IsNotEmpty({ message: 'Product NAME is required' })
    @MaxLength(255)
    NAME: string;

    @IsOptional()
    @IsString()
    DESCRIPTION?: string | null;

    @IsOptional()
    @IsString()
    @MaxLength(20)
    UNIT_CODE?: string = 'Pce';

    @IsOptional()
    @IsEnum(ProductType)
    PRODUCT_TYPE?: ProductType = ProductType.GOODS;

    @IsOptional()
    @IsEnum(ProductStatus)
    STATUS?: ProductStatus = ProductStatus.ACTIVE;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    CATEGORY_ID?: number | null;

    @IsOptional()
    @IsString()
    @MaxLength(50)
    DEFAULT_VENDOR_CODE?: string | null;

    @IsOptional()
    @IsObject()
    EXTRA_ATTRIBUTES?: ProductExtraAttributes;
}
