import { Type } from 'class-transformer';
import {
    ArrayMinSize,
    IsArray,
    IsEnum,
    IsInt,
    IsNotEmpty,
    IsNumber,
    IsOptional,
    IsString,
    MaxLength,
    Min,
    ValidateNested,
} from 'class-validator';
import { PrLogSourceApp } from 'src/common/Entities/pursys/table/PURCHASE_REQUISITION_LOGS.entity';

export class SubmitPrDto {
    @IsString()
    @IsNotEmpty()
    @MaxLength(20)
    ACTOR_EMPNO: string;

    @IsOptional()
    @IsEnum(PrLogSourceApp)
    SOURCE_APP?: PrLogSourceApp;

    @IsOptional()
    @IsString()
    @MaxLength(500)
    REMARK?: string;
}

export class ResubmitPrDto {
    @IsString()
    @IsNotEmpty()
    @MaxLength(20)
    ACTOR_EMPNO: string;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    VERSION?: number;

    @IsOptional()
    @IsEnum(PrLogSourceApp)
    SOURCE_APP?: PrLogSourceApp;

    @IsOptional()
    @IsString()
    @MaxLength(500)
    REMARK?: string;
}

export class CancelPrDto {
    @IsString()
    @IsNotEmpty()
    @MaxLength(20)
    ACTOR_EMPNO: string;

    @IsOptional()
    @IsEnum(PrLogSourceApp)
    SOURCE_APP?: PrLogSourceApp;

    @IsOptional()
    @IsString()
    @MaxLength(500)
    REMARK?: string;
}

export class RecreatePrDto {
    @IsString()
    @IsNotEmpty()
    @MaxLength(20)
    ACTOR_EMPNO: string;

    @IsOptional()
    @IsString()
    @MaxLength(10)
    REQUIRED_DATE?: string;
}

export class PreviewApprovalItemDto {
    @Type(() => Number)
    @IsInt()
    @Min(1)
    BUDGET_LINE_ID: number;

    @Type(() => Number)
    @IsNumber()
    @Min(0.01)
    LINE_TOTAL_THB: number;
}

export class PreviewApprovalDto {
    @IsString()
    @IsNotEmpty()
    @MaxLength(20)
    REQUESTER_EMPNO: string;

    @IsString()
    @IsNotEmpty()
    @MaxLength(30)
    COST_CENTER_ID: string;

    @IsOptional()
    @IsString()
    @MaxLength(10)
    TX_DATE?: string;

    @IsArray()
    @ArrayMinSize(1)
    @ValidateNested({ each: true })
    @Type(() => PreviewApprovalItemDto)
    items: PreviewApprovalItemDto[];
}

export class ByFormQueryDto {
    @Type(() => Number)
    @IsInt()
    nfrmno: number;

    @IsString()
    @IsNotEmpty()
    vorgno: string;

    @IsString()
    @IsNotEmpty()
    cyear: string;

    @IsString()
    @IsNotEmpty()
    cyear2: string;

    @Type(() => Number)
    @IsInt()
    nrunno: number;

    @IsOptional()
    @IsString()
    empno?: string;
}
