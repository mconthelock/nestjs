import { IsNotEmpty, IsString, IsInt, IsOptional, MaxLength, Min } from 'class-validator';
import { Type } from 'class-transformer';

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
}
