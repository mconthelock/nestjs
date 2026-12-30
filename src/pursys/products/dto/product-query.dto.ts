import { Transform, Type } from 'class-transformer';
import { IsArray, IsEnum, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { ProductStatus, ProductType } from 'src/common/Entities/pursys/table/PRODUCTS.entity';
import { normalizeCategoryOwners } from 'src/common/Entities/pursys/table/CATEGORIES.entity';

export class ProductQueryDto {
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(0)
    draw?: number;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(0)
    start?: number;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(500)
    length?: number;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    page?: number;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(500)
    limit?: number;

    @IsOptional()
    @Transform(({ value }) => (typeof value === 'object' && value !== null ? value.value : value))
    @IsString()
    search?: string;

    @IsOptional()
    @IsString()
    keyword?: string;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    CATEGORY_ID?: number;

    @IsOptional()
    @IsEnum(ProductType)
    PRODUCT_TYPE?: ProductType;

    @IsOptional()
    @IsEnum(ProductStatus)
    STATUS?: ProductStatus;

    @IsOptional()
    @IsString()
    DEFAULT_VENDOR_CODE?: string;

    @IsOptional()
    @IsString()
    LEGACY_EXPENSE_TYPE?: string;

    @IsOptional()
    @IsString()
    LEGACY_CATALOG_ID?: string;

    @IsOptional()
    @IsString()
    sortBy?: string;

    @IsOptional()
    @IsString()
    sortDir?: 'ASC' | 'DESC' | 'asc' | 'desc';

    @IsOptional()
    @Transform(({ value }) => normalizeCategoryOwners(value))
    @IsArray()
    @IsString({ each: true })
    OWNER_CODES?: string[] | null;
}
