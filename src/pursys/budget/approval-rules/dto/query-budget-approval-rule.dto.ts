import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';

export class QueryBudgetApprovalRuleDto {
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    categoryId?: number;

    @IsOptional()
    @IsString()
    @MaxLength(2)
    mainTypeCode?: string;

    @IsOptional()
    @IsString()
    includeInactive?: string;
}
