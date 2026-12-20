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

export class ListBudgetPlansQueryDto {
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    cycleId?: number;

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
    @Transform(({ value }) => {
        if (value === undefined || value === null || value === '') {
            return undefined;
        }
        return value === true || value === 'true' || value === '1';
    })
    @IsBoolean()
    isSnapshot?: boolean;
}
