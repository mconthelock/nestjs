import { Transform, Type } from 'class-transformer';
import {
    IsBoolean,
    IsEnum,
    IsInt,
    IsOptional,
    IsString,
    Max,
    MaxLength,
    Min,
} from 'class-validator';
import { BudgetCycleType } from 'src/common/Entities/pursys/table/BUDGET_CYCLES.entity';

export enum ReportPeriodMode {
    MONTHLY = 'MONTHLY',
    YTD = 'YTD',
    FULL_YEAR = 'FULL_YEAR',
}

export enum BudgetReportType {
    ACTUAL_VS_BUDGET = 'actual-vs-budget',
    VARIANCE = 'variance',
    FIVE_YEAR = 'five-year',
    SHARED_POOL_USAGE = 'shared-pool-usage',
    CASH_FLOW = 'cash-flow',
}

function parseOptionalBoolean(value: unknown): unknown {
    if (value === undefined || value === null || value === '') {
        return undefined;
    }
    if (typeof value === 'boolean') {
        return value;
    }
    const normalized = String(value).trim().toLowerCase();
    if (normalized === 'true' || normalized === '1') {
        return true;
    }
    if (normalized === 'false' || normalized === '0') {
        return false;
    }
    return value;
}

export class BaseBudgetReportQueryDto {
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(2000)
    @Max(2150)
    fiscalYear?: number;

    @IsOptional()
    @IsEnum(BudgetCycleType)
    cycleType?: BudgetCycleType;

    @IsOptional()
    @IsString()
    @MaxLength(30)
    divId?: string;

    @IsOptional()
    @IsString()
    @MaxLength(30)
    deptId?: string;

    @IsOptional()
    @IsString()
    @MaxLength(30)
    costCenterId?: string;

    @IsOptional()
    @IsString()
    @MaxLength(2)
    mainTypeCode?: string;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    categoryId?: number;

    @IsOptional()
    @IsString()
    @MaxLength(30)
    glAccountCode?: string;

    @IsOptional()
    @Transform(({ value }) => parseOptionalBoolean(value))
    @IsBoolean()
    includeInReview?: boolean;
}

export class DashboardQueryDto {
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(2000)
    @Max(2150)
    fiscalYear?: number;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(12)
    asOfMonth?: number;

    @IsOptional()
    @IsEnum(BudgetCycleType)
    cycleType?: BudgetCycleType;

    @IsOptional()
    @IsString()
    @MaxLength(30)
    divId?: string;

    @IsOptional()
    @IsString()
    @MaxLength(30)
    deptId?: string;

    @IsOptional()
    @IsString()
    @MaxLength(30)
    costCenterId?: string;

    @IsOptional()
    @Transform(({ value }) => parseOptionalBoolean(value))
    @IsBoolean()
    includeInReview?: boolean;
}

export class ActualVsBudgetQueryDto extends BaseBudgetReportQueryDto {
    @IsOptional()
    @IsEnum(ReportPeriodMode)
    mode?: ReportPeriodMode;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(12)
    fiscalMonth?: number;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(12)
    upToMonth?: number;
}

export class VarianceReportQueryDto extends BaseBudgetReportQueryDto {
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(12)
    upToMonth?: number;
}

export class FiveYearReportQueryDto extends BaseBudgetReportQueryDto {}

export class SharedPoolUsageReportQueryDto {
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(2000)
    @Max(2150)
    fiscalYear?: number;

    @IsOptional()
    @IsEnum(BudgetCycleType)
    cycleType?: BudgetCycleType;

    @IsOptional()
    @IsString()
    @MaxLength(2)
    mainTypeCode?: string;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    categoryId?: number;

    @IsOptional()
    @IsString()
    @MaxLength(30)
    ownerDeptId?: string;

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
    @Transform(({ value }) => parseOptionalBoolean(value))
    @IsBoolean()
    includeInactive?: boolean;

    @IsOptional()
    @Transform(({ value }) => parseOptionalBoolean(value))
    @IsBoolean()
    includeInReview?: boolean;
}

export class CashFlowReportQueryDto extends BaseBudgetReportQueryDto {
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(2000)
    @Max(2150)
    paymentFiscalYear?: number;
}

export class ExportReportQueryDto extends BaseBudgetReportQueryDto {
    @IsOptional()
    @IsEnum(ReportPeriodMode)
    mode?: ReportPeriodMode;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(12)
    fiscalMonth?: number;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(12)
    upToMonth?: number;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(2000)
    @Max(2150)
    paymentFiscalYear?: number;

    @IsOptional()
    @IsString()
    @MaxLength(30)
    ownerDeptId?: string;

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
    @Transform(({ value }) => parseOptionalBoolean(value))
    @IsBoolean()
    includeInactive?: boolean;
}
