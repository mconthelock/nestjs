import { Type } from 'class-transformer';
import {
    IsInt,
    IsNotEmpty,
    IsNumber,
    IsOptional,
    IsPositive,
    IsString,
    MaxLength,
    Min,
} from 'class-validator';

export class QuotationItemDto {
    @Type(() => Number)
    @IsInt()
    @Min(1)
    PRODUCT_ID: number;

    @IsOptional()
    @IsString()
    @MaxLength(50)
    VENDOR_CODE?: string | null;

    @IsOptional()
    @IsString()
    @MaxLength(255)
    VENDOR_NAME?: string | null;

    @IsString()
    @IsNotEmpty()
    @MaxLength(20)
    UNIT_CODE: string;

    @Type(() => Number)
    @IsNumber({ maxDecimalPlaces: 4 }, { message: 'UNIT_PRICE must have at most 4 decimal places' })
    @IsPositive({ message: 'UNIT_PRICE must be greater than 0' })
    UNIT_PRICE: number;

    @IsOptional()
    @IsString()
    @MaxLength(10)
    CURRENCY_CODE?: string = 'Bt.';

    @IsOptional()
    @Type(() => Number)
    @IsNumber({ maxDecimalPlaces: 2 })
    @Min(1, { message: 'MIN_QUANTITY must be at least 1' })
    MIN_QUANTITY?: number = 1;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(0)
    LEAD_TIME_DAYS?: number = 0;

    @IsOptional()
    @IsString()
    @MaxLength(255)
    REMARKS?: string | null;
}
