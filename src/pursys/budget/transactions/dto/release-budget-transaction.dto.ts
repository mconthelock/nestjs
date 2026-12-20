import { Transform, Type } from 'class-transformer';
import {
    IsBoolean,
    IsEnum,
    IsInt,
    IsNotEmpty,
    IsNumber,
    IsOptional,
    IsString,
    MaxLength,
    Min,
} from 'class-validator';
import { BudgetRefDocType } from 'src/common/Entities/pursys/table/BUDGET_TRANSACTIONS.entity';

export class ReleaseBudgetTransactionDto {
    @Type(() => Number)
    @IsInt()
    @Min(1)
    BUDGET_LINE_ID: number;

    @IsEnum(BudgetRefDocType)
    REF_DOC_TYPE: BudgetRefDocType;

    @IsString()
    @IsNotEmpty()
    @MaxLength(50)
    REF_DOC_NO: string;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    REF_LINE_NO?: number | null;

    @IsOptional()
    @IsString()
    @MaxLength(10)
    ORIG_CURRENCY?: string;

    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    @Min(0.01)
    ORIG_AMOUNT?: number;

    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    @Min(0.000001)
    EXCHANGE_RATE?: number;

    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    @Min(0.01)
    AMOUNT_THB?: number;

    @IsOptional()
    @Transform(({ value }) => value === true || value === 'true' || value === '1')
    @IsBoolean()
    RELEASE_FULL?: boolean;

    @IsOptional()
    @IsString()
    @MaxLength(30)
    CONSUMER_DIV_ID?: string | null;

    @IsOptional()
    @IsString()
    @MaxLength(30)
    CONSUMER_DEPT_ID?: string | null;

    @IsOptional()
    @IsString()
    @MaxLength(30)
    CONSUMER_COST_CENTER_ID?: string | null;

    @IsString()
    @IsNotEmpty()
    @MaxLength(10)
    TX_DATE: string;

    @IsOptional()
    @IsString()
    @MaxLength(20)
    CREATED_BY?: string | null;
}
