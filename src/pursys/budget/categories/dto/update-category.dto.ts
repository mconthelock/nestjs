import {
    IsEnum,
    IsInt,
    IsOptional,
    IsString,
    MaxLength,
} from 'class-validator';
import { Type } from 'class-transformer';
import { BudgetCategoryScope } from 'src/common/Entities/pursys/table/BUDGET_CATEGORIES.entity';

export class UpdateBudgetCategoryDto {
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    PARENT_ID?: number | null;

    @IsOptional()
    @IsString()
    @MaxLength(50)
    CODE?: string;

    @IsOptional()
    @IsString()
    @MaxLength(255)
    NAME_TH?: string;

    @IsOptional()
    @IsString()
    @MaxLength(255)
    NAME_EN?: string | null;

    @IsOptional()
    @IsEnum(BudgetCategoryScope)
    SCOPE?: BudgetCategoryScope;

    @IsOptional()
    @IsString()
    @MaxLength(30)
    OWNER_DEPT_ID?: string | null;
}
