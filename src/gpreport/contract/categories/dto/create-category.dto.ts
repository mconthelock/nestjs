import { IsString, IsDate, IsNumber, IsOptional } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateCategoryDto {
    @IsString()
    TYPE_NAME_TH: string;

    @IsString()
    TYPE_NAME_EN: string;

    @IsNumber()
    @Type(() => Number)
    SORT_ORDER: number;

    @IsString()
    IS_ACTIVE: string;

    @IsOptional()
    @IsString()
    CREATED_BY?: string;

    @IsOptional()
    @IsDate()
    @Type(() => Date)
    CREATED_AT?: Date;

    @IsOptional()
    @IsString()
    UPDATED_BY?: string;

    @IsOptional()
    @IsDate()
    @Type(() => Date)
    UPDATED_AT?: Date;
}
