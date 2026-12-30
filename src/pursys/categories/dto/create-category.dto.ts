import { IsArray, IsNotEmpty, IsString, IsInt, IsOptional, MaxLength, Min } from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { normalizeCategoryOwners } from 'src/common/Entities/pursys/table/CATEGORIES.entity';

export class CreateCategoryDto {
    @IsString()
    @IsNotEmpty({ message: 'Category CATEGORY_NAME is required' })
    @MaxLength(255)
    CATEGORY_NAME: string;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    PARENT_ID?: number | null;

    @IsOptional()
    @Transform(({ value }) => normalizeCategoryOwners(value))
    @IsArray()
    @IsString({ each: true })
    OWNERS?: string[] | null;
}
