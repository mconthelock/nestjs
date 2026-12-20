import {
    IsEnum,
    IsInt,
    IsNotEmpty,
    IsOptional,
    IsString,
    Length,
    MaxLength,
} from 'class-validator';
import { Type } from 'class-transformer';
import { BudgetCategoryScope } from 'src/common/Entities/pursys/table/BUDGET_CATEGORIES.entity';

export class CreateBudgetCategoryDto {
    @IsString()
    @IsNotEmpty()
    @Length(2, 2)
    MAIN_TYPE_CODE: string;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    PARENT_ID?: number | null;

    @IsString()
    @IsNotEmpty()
    @MaxLength(50)
    CODE: string;

    @IsString()
    @IsNotEmpty()
    @MaxLength(255)
    NAME_TH: string;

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

    @IsOptional()
    @IsString()
    @MaxLength(30)
    GL_ACCOUNT_CODE?: string | null;

    @IsOptional()
    @IsString()
    @MaxLength(20)
    CREATED_BY?: string | null;
}
