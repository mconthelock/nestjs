import { Type } from 'class-transformer';
import {
    IsArray,
    IsIn,
    IsInt,
    IsOptional,
    IsString,
    Min,
    ValidateNested,
} from 'class-validator';

export class FormItemDto {
    @IsInt()
    @Min(1)
    @Type(() => Number)
    QUESTION_ID: number;

    @IsOptional()
    @IsInt()
    @Min(1)
    @Type(() => Number)
    SORT_ORDER?: number;

    @IsOptional()
    @IsIn([0, 1])
    @Type(() => Number)
    IS_REQUIRED?: number;
}

export class UpsertFormDto {
    @IsOptional()
    @IsString()
    STATUS?: string;

    @IsOptional()
    @IsIn([0, 1])
    @Type(() => Number)
    ALLOW_ADMIN_EDITING?: number;

    @IsOptional()
    @IsString()
    CREATED_BY?: string;

    @IsOptional()
    @IsString()
    UPDATED_BY?: string;

    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => FormItemDto)
    ITEMS: FormItemDto[];
}
