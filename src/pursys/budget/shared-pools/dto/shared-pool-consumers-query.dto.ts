import { Type } from 'class-transformer';
import {
    IsEnum,
    IsInt,
    IsOptional,
    IsString,
    MaxLength,
} from 'class-validator';
import { BudgetCycleType } from 'src/common/Entities/pursys/table/BUDGET_CYCLES.entity';

export class SharedPoolConsumersQueryDto {
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    fiscalYear?: number;

    @IsOptional()
    @IsEnum(BudgetCycleType)
    cycleType?: BudgetCycleType;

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
}
