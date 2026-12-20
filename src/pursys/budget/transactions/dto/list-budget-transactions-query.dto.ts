import { Transform, Type } from 'class-transformer';
import {
    IsBoolean,
    IsEnum,
    IsInt,
    IsOptional,
    IsString,
    MaxLength,
    Min,
} from 'class-validator';
import {
    BudgetRefDocType,
    BudgetTxType,
} from 'src/common/Entities/pursys/table/BUDGET_TRANSACTIONS.entity';

export class ListBudgetTransactionsQueryDto {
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
    fiscalYear?: number;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    categoryId?: number;

    @IsOptional()
    @IsEnum(BudgetTxType)
    txType?: BudgetTxType;

    @IsOptional()
    @IsEnum(BudgetRefDocType)
    refDocType?: BudgetRefDocType;

    @IsOptional()
    @IsString()
    @MaxLength(50)
    refDocNo?: string;

    @IsOptional()
    @IsString()
    @MaxLength(30)
    costCenterId?: string;

    @IsOptional()
    @IsString()
    @MaxLength(30)
    consumerDivId?: string;

    @IsOptional()
    @IsString()
    @MaxLength(30)
    consumerDeptId?: string;

    @IsOptional()
    @IsString()
    @MaxLength(30)
    consumerCostCenterId?: string;

    @IsOptional()
    @IsString()
    @MaxLength(10)
    fromDate?: string;

    @IsOptional()
    @IsString()
    @MaxLength(10)
    toDate?: string;

    @IsOptional()
    @Transform(({ value }) => {
        if (value === undefined || value === null || value === '') {
            return undefined;
        }
        return value === true || value === 'true' || value === '1';
    })
    @IsBoolean()
    isOverBudgetWarn?: boolean;
}
