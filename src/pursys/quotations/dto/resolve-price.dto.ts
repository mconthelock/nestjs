import { Type } from 'class-transformer';
import {
    IsDateString,
    IsInt,
    IsNumber,
    IsOptional,
    IsString,
    Min,
} from 'class-validator';

export class ResolvePriceDto {
    @Type(() => Number)
    @IsInt()
    @Min(1)
    productId: number;

    @IsOptional()
    @IsString()
    vendorCode?: string;

    @Type(() => Number)
    @IsNumber({ maxDecimalPlaces: 2 })
    @Min(1)
    quantity: number;

    @IsOptional()
    @IsDateString()
    asOfDate?: string;
}
