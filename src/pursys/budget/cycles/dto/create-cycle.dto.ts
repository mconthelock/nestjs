import { Type } from 'class-transformer';
import {
    IsEnum,
    IsInt,
    IsOptional,
    IsString,
    Max,
    MaxLength,
    Min,
} from 'class-validator';
import {
    BudgetCycleStatus,
    BudgetCycleType,
} from 'src/common/Entities/pursys/table/BUDGET_CYCLES.entity';

export class CreateBudgetCycleDto {
    @Type(() => Number)
    @IsInt()
    @Min(2000)
    @Max(2100)
    FISCAL_YEAR: number;

    @IsEnum(BudgetCycleType)
    CYCLE_TYPE: BudgetCycleType;

    @IsOptional()
    @IsEnum(BudgetCycleStatus)
    STATUS?: BudgetCycleStatus;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(0)
    @Max(12)
    LOCKED_UNTIL_MONTH?: number;

    @IsOptional()
    @IsString()
    @MaxLength(20)
    CREATED_BY?: string | null;
}
