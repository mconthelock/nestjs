import { Type } from 'class-transformer';
import {
    IsEnum,
    IsInt,
    IsNumber,
    IsOptional,
    IsString,
    Max,
    MaxLength,
    Min,
} from 'class-validator';
import { BudgetCycleType } from 'src/common/Entities/pursys/table/BUDGET_CYCLES.entity';

export class CheckYtdBudgetDto {
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    budgetLineId?: number;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    planId?: number;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(2000)
    @Max(2100)
    fiscalYear?: number;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(12)
    txMonth?: number;

    @IsOptional()
    @IsString()
    @MaxLength(10)
    txDate?: string;

    @IsOptional()
    @IsString()
    @MaxLength(30)
    costCenterId?: string;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    categoryId?: number;

    @IsOptional()
    @IsEnum(BudgetCycleType)
    cycleType?: BudgetCycleType;

    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    @Min(0)
    amountThb?: number;

    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    @Min(0)
    origAmount?: number;

    @IsOptional()
    @IsString()
    @MaxLength(10)
    origCurrency?: string;

    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    @Min(0.000001)
    exchangeRate?: number;
}
