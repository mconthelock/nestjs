import { Transform, Type } from 'class-transformer';
import {
    IsBoolean,
    IsEnum,
    IsInt,
    IsOptional,
    IsString,
    MaxLength,
} from 'class-validator';
import { BudgetCycleType } from 'src/common/Entities/pursys/table/BUDGET_CYCLES.entity';

export class SharedPoolsQueryDto {
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    fiscalYear?: number;

    @IsOptional()
    @IsEnum(BudgetCycleType)
    cycleType?: BudgetCycleType;

    @IsOptional()
    @IsString()
    @MaxLength(2)
    mainTypeCode?: string;

    @IsOptional()
    @IsString()
    @MaxLength(30)
    ownerDeptId?: string;

    @IsOptional()
    @Transform(({ value }) => value === true || value === 'true' || value === '1')
    @IsBoolean()
    includeInactive?: boolean;
}
