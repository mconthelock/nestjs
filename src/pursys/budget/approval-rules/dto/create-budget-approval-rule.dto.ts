import { Type } from 'class-transformer';
import {
    IsBoolean,
    IsEnum,
    IsInt,
    IsNumber,
    IsOptional,
    IsString,
    MaxLength,
    Min,
} from 'class-validator';
import { BudgetApproverType } from 'src/common/Entities/pursys/table/BUDGET_APPROVAL_RULES.entity';

export class CreateBudgetApprovalRuleDto {
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    BUDGET_CATEGORY_ID?: number | null;

    @IsOptional()
    @IsString()
    @MaxLength(2)
    MAIN_TYPE_CODE?: string | null;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    STEP_ORDER?: number;

    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    @Min(0)
    MIN_AMOUNT_THB?: number;

    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    @Min(0.01)
    MAX_AMOUNT_THB?: number | null;

    @IsEnum(BudgetApproverType)
    APPROVER_TYPE: BudgetApproverType;

    @IsOptional()
    @IsString()
    @MaxLength(30)
    APPROVER_ORG_ID?: string | null;

    @IsOptional()
    @IsString()
    @MaxLength(20)
    APPROVER_POS_NO?: string | null;

    @IsOptional()
    @IsString()
    @MaxLength(20)
    APPROVER_EMPNO?: string | null;

    @IsOptional()
    @IsString()
    @MaxLength(100)
    ROLE_LABEL?: string | null;

    @IsOptional()
    @IsBoolean()
    IS_ACTIVE?: boolean;

    @IsOptional()
    @IsString()
    @MaxLength(20)
    CREATED_BY?: string | null;
}
