import { IntersectionType, PartialType } from '@nestjs/mapped-types';
import { Transform } from 'class-transformer';
import { IsIn, IsNumber, IsOptional, IsString, Matches, Max, MaxLength, Min, ValidateIf } from 'class-validator';

export class PilineMaterialKeyDto {
    @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
    @IsString()
    @MaxLength(10)
    @Matches(/\S/)
    MAT_CODE: string;
}

class MaterialFieldsDto {
    @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
    @IsString()
    @MaxLength(100)
    @Matches(/\S/)
    MAT_NAME: string;

    @IsOptional()
    @IsNumber({ maxDecimalPlaces: 2 })
    @Min(-999.99)
    @Max(999.99)
    THICKNESS?: number | null;

    @IsOptional()
    @IsString()
    @MaxLength(20)
    DIMENSION?: string | null;

    @IsOptional()
    @IsString()
    @MaxLength(100)
    VENDOR?: string | null;

    @IsOptional()
    @IsString()
    @MaxLength(100)
    PROTECT_SHEET?: string | null;

    @ValidateIf((_, value) => value !== undefined)
    @IsIn(['0', '1'])
    STATUS?: string;
}

export class CreatePilineMaterialDto extends IntersectionType(PilineMaterialKeyDto, MaterialFieldsDto) {}

export class UpdatePilineMaterialDto extends PartialType(MaterialFieldsDto, { skipNullProperties: false }) {}
