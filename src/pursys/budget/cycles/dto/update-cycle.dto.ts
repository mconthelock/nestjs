import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, Max, Min } from 'class-validator';
import { BudgetCycleStatus } from 'src/common/Entities/pursys/table/BUDGET_CYCLES.entity';

export class UpdateBudgetCycleDto {
    @IsOptional()
    @IsEnum(BudgetCycleStatus)
    STATUS?: BudgetCycleStatus;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(0)
    @Max(12)
    LOCKED_UNTIL_MONTH?: number;
}
