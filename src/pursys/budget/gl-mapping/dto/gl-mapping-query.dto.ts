import { Transform } from 'class-transformer';
import { IsBoolean, IsEnum, IsOptional, IsString } from 'class-validator';
import { BudgetCategoryScope } from 'src/common/Entities/pursys/table/BUDGET_CATEGORIES.entity';

export class GlMappingQueryDto {
    @IsOptional()
    @IsString()
    mainTypeCode?: string;

    @IsOptional()
    @IsEnum(BudgetCategoryScope)
    scope?: BudgetCategoryScope;

    @IsOptional()
    @IsString()
    glAccountCode?: string;

    @IsOptional()
    @Transform(({ value }) => value === 'true' || value === true || value === '1')
    @IsBoolean()
    unmappedOnly?: boolean;
}
