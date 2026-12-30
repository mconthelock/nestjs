import { Type } from 'class-transformer';
import {
    ArrayNotEmpty,
    IsArray,
    IsDateString,
    IsNotEmpty,
    IsOptional,
    IsString,
    MaxLength,
    ValidateNested,
} from 'class-validator';
import { QuotationItemDto } from './quotation-item.dto';

export class CreateQuotationDto {
    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    QUOTATION_NO: string;

    @IsString()
    @IsNotEmpty()
    @MaxLength(50)
    VENDOR_CODE: string;

    @IsOptional()
    @IsString()
    @MaxLength(255)
    VENDOR_NAME?: string | null;

    @IsDateString()
    QUOTATION_DATE: string;

    @IsDateString()
    VALID_FROM: string;

    @IsDateString()
    VALID_TO: string;

    @IsOptional()
    @IsString()
    @MaxLength(500)
    DOCUMENT_URL?: string | null;

    @IsOptional()
    @IsString()
    REMARKS?: string | null;

    @IsOptional()
    @IsString()
    @MaxLength(50)
    CREATED_BY?: string | null;

    @IsOptional()
    @IsString()
    @MaxLength(50)
    DEPT_CODE?: string | null;

    @IsOptional()
    @IsArray()
    @ArrayNotEmpty()
    @ValidateNested({ each: true })
    @Type(() => QuotationItemDto)
    items?: QuotationItemDto[];
}
