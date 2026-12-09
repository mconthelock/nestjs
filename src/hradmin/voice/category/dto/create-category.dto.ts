import { Type } from 'class-transformer';
import { IsDate, IsNumber, IsOptional, IsString } from 'class-validator';

export class CreateCategoryDto {
    @IsOptional()
    @IsNumber()
    @Type(() => Number)
    PARENT_ID: number;

    @IsString()
    CATEGORY_CODE: string;

    @IsString()
    NAME_TH: string;

    @IsString()
    NAME_EN: string;

    @IsString()
    DESCRIPTION_TH: string;

    @IsString()
    DESCRIPTION_EN: string;

    @IsNumber()
    @Type(() => Number)
    SORT_ORDER: number;

    @IsNumber()
    @Type(() => Number)
    IS_ACTIVE: number;

    @IsString()
    CREATED_BY: string;

    @IsOptional()
    @IsDate()
    @Type(() => Date)
    CREATED_AT?: Date;

    @IsString()
    UPDATED_BY: string;

    @IsOptional()
    @IsDate()
    @Type(() => Date)
    UPDATED_AT?: Date;
}
