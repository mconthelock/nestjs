import { Type } from 'class-transformer';
import {
    IsArray,
    IsBoolean,
    IsEnum,
    IsInt,
    IsNotEmpty,
    IsNumber,
    IsOptional,
    IsString,
    Max,
    MaxLength,
    Min,
    ValidateIf,
    ValidateNested,
} from 'class-validator';
import { BudgetCycleType } from 'src/common/Entities/pursys/table/BUDGET_CYCLES.entity';

export class IeBgpPaymentPlanInputDto {
    @Type(() => Number)
    @IsInt()
    @Min(2000)
    @Max(2150)
    paymentFiscalYear: number;

    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(12)
    paymentFiscalMonth: number;

    @Type(() => Number)
    @IsNumber({ maxDecimalPlaces: 2 })
    @Min(0)
    paymentAmountThb: number;

    @IsOptional()
    @IsBoolean()
    isManualOverride?: boolean;
}

export class IeBgpDetailInputDto {
    @Type(() => Number)
    @IsInt()
    @Min(1)
    categoryId: number;

    @Type(() => Number)
    @IsInt()
    @Min(2000)
    @Max(2150)
    targetYear: number;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(12)
    fiscalMonth?: number | null;

    @Type(() => Number)
    @IsNumber({ maxDecimalPlaces: 2 })
    @Min(0)
    budgetAmountThb: number;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(-24)
    @Max(60)
    paymentOffsetMonths?: number;

    @IsOptional()
    @Type(() => Number)
    @IsNumber({ maxDecimalPlaces: 2 })
    @Min(0)
    referenceTotalThb?: number | null;

    @IsOptional()
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => IeBgpPaymentPlanInputDto)
    paymentPlans?: IeBgpPaymentPlanInputDto[];
}

export class SaveIeBgpDraftDto {
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    nfrmno?: number;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    NFRMNO?: number;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    nno?: number;

    @IsOptional()
    @IsString()
    @MaxLength(20)
    vorgno?: string;

    @IsOptional()
    @IsString()
    @MaxLength(20)
    VORGNO?: string;

    @IsOptional()
    @IsString()
    @MaxLength(4)
    cyear?: string;

    @IsOptional()
    @IsString()
    @MaxLength(4)
    CYEAR?: string;

    @IsOptional()
    @IsString()
    @MaxLength(4)
    cyear2?: string;

    @IsOptional()
    @IsString()
    @MaxLength(4)
    CYEAR2?: string;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    nrunno?: number;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    NRUNNO?: number;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    runno?: number;

    @ValidateIf((o) => o.CYCLE_ID === undefined)
    @Type(() => Number)
    @IsInt()
    @Min(1)
    cycleId?: number;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    CYCLE_ID?: number;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(2000)
    @Max(2150)
    fiscalYear?: number;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(2000)
    @Max(2150)
    FISCAL_YEAR?: number;

    @IsOptional()
    @IsEnum(BudgetCycleType)
    cycleType?: BudgetCycleType;

    @IsOptional()
    @IsEnum(BudgetCycleType)
    CYCLE_TYPE?: BudgetCycleType;

    @IsOptional()
    @IsString()
    @MaxLength(30)
    divId?: string | null;

    @IsOptional()
    @IsString()
    @MaxLength(30)
    DIV_ID?: string | null;

    @IsOptional()
    @IsString()
    @MaxLength(30)
    deptId?: string | null;

    @IsOptional()
    @IsString()
    @MaxLength(30)
    DEPT_ID?: string | null;

    @ValidateIf((o) => o.COST_CENTER_ID === undefined)
    @IsString()
    @IsNotEmpty()
    @MaxLength(30)
    costCenterId?: string;

    @IsOptional()
    @IsString()
    @IsNotEmpty()
    @MaxLength(30)
    COST_CENTER_ID?: string;

    @IsOptional()
    @IsString()
    @MaxLength(1000)
    remark?: string | null;

    @IsOptional()
    @IsString()
    @MaxLength(1000)
    REMARK?: string | null;

    @IsOptional()
    @IsString()
    @MaxLength(20)
    reqBy?: string;

    @IsOptional()
    @IsString()
    @MaxLength(20)
    REQBY?: string;

    @IsOptional()
    @IsString()
    @MaxLength(20)
    inputBy?: string;

    @IsOptional()
    @IsString()
    @MaxLength(20)
    INPUTBY?: string;

    @IsOptional()
    @IsString()
    @MaxLength(20)
    submittedBy?: string;

    @IsOptional()
    @IsString()
    @MaxLength(20)
    SUBMITTED_BY?: string;

    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => IeBgpDetailInputDto)
    details: IeBgpDetailInputDto[];
}
