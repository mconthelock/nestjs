import { Type } from 'class-transformer';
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
import {
    PurchaserApprovalMode,
    PurchaserApproverType,
} from 'src/common/Entities/pursys/table/PURCHASER_COST_CENTER_MAP.entity';

export class CreatePurchaserMapDto {
    @IsString()
    @IsNotEmpty()
    @MaxLength(30)
    COST_CENTER_ID: string;

    @IsOptional()
    @IsEnum(PurchaserApproverType)
    APPROVER_TYPE?: PurchaserApproverType;

    @IsOptional()
    @IsString()
    @MaxLength(20)
    PURCHASER_EMPNO?: string | null;

    @IsOptional()
    @IsString()
    @MaxLength(30)
    APPROVER_ORG_ID?: string | null;

    @IsOptional()
    @IsString()
    @MaxLength(20)
    APPROVER_POS_NO?: string | null;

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

    @IsOptional()
    @IsString()
    @MaxLength(100)
    ROLE_LABEL?: string | null;

    @IsOptional()
    @IsEnum(PurchaserApprovalMode)
    APPROVAL_MODE?: PurchaserApprovalMode;

    @IsOptional()
    @IsBoolean()
    IS_PRIMARY?: boolean;

    @IsOptional()
    @IsBoolean()
    IS_ACTIVE?: boolean;

    @IsOptional()
    @IsString()
    @MaxLength(20)
    CREATED_BY?: string | null;
}
