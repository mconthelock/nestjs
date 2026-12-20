import { Type } from 'class-transformer';
import {
    ArrayNotEmpty,
    IsArray,
    IsInt,
    IsOptional,
    IsString,
    MaxLength,
    ValidateNested,
} from 'class-validator';

export class BulkGlMappingItemDto {
    @Type(() => Number)
    @IsInt()
    CATEGORY_ID: number;

    @IsOptional()
    @IsString()
    @MaxLength(30)
    GL_ACCOUNT_CODE?: string | null;
}

export class BulkGlMappingDto {
    @IsArray()
    @ArrayNotEmpty()
    @ValidateNested({ each: true })
    @Type(() => BulkGlMappingItemDto)
    items: BulkGlMappingItemDto[];
}
