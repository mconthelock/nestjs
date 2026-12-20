import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, MaxLength } from 'class-validator';
import { BudgetCycleType } from 'src/common/Entities/pursys/table/BUDGET_CYCLES.entity';
import { IeBgpFormStatus } from 'src/common/Entities/webform/table/IEBGP_FORM.entity';

export class ListIeBgpQueryDto {
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    fiscalYear?: number;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    cycleId?: number;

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
    @IsEnum(IeBgpFormStatus)
    status?: IeBgpFormStatus;

    @IsOptional()
    @IsString()
    @MaxLength(20)
    submittedBy?: string;
}
