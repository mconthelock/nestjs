import { Type } from 'class-transformer';
import {
    IsArray,
    IsIn,
    IsNumber,
    IsOptional,
    IsString,
    MaxLength,
    ValidateNested,
} from 'class-validator';

export class ParseQuotationDocumentDto {
    @IsOptional()
    @IsString()
    @MaxLength(50)
    vendorCode?: string;

    @IsOptional()
    @IsIn(['document', 'photo'])
    mode?: 'document' | 'photo';
}

export class RematchQuotationItemDto {
    @IsOptional()
    @IsString()
    @MaxLength(100)
    raw_sku?: string | null;

    @IsString()
    @MaxLength(500)
    raw_name: string;

    @IsOptional()
    @IsString()
    @MaxLength(30)
    unit_code?: string | null;

    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    unit_price?: number | null;
}

export class RematchQuotationProductsDto {
    @IsOptional()
    @IsString()
    @MaxLength(50)
    vendorCode?: string;

    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => RematchQuotationItemDto)
    items: RematchQuotationItemDto[];
}
