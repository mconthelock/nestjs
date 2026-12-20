import { IsBoolean, IsEnum, IsOptional, IsString } from 'class-validator';
import { Transform } from 'class-transformer';
import { BudgetCategoryScope } from 'src/common/Entities/pursys/table/BUDGET_CATEGORIES.entity';

export class CategoryTreeQueryDto {
    @IsOptional()
    @IsString()
    mainTypeCode?: string;

    @IsOptional()
    @IsEnum(BudgetCategoryScope)
    scope?: BudgetCategoryScope;

    @IsOptional()
    @IsString()
    ownerDeptId?: string;

    @IsOptional()
    @Transform(({ value }) => value === 'true' || value === true || value === '1')
    @IsBoolean()
    includeInactive?: boolean;
}
