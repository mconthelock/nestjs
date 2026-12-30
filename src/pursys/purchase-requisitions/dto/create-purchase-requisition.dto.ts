import { Type } from 'class-transformer';
import {
    ArrayMinSize,
    IsArray,
    IsInt,
    IsNotEmpty,
    IsNumber,
    IsOptional,
    IsString,
    MaxLength,
    Min,
    ValidateNested,
} from 'class-validator';

export class CreatePurchaseRequisitionItemDto {
    @Type(() => Number)
    @IsInt()
    @Min(1)
    QUOTATION_ITEM_ID: number;

    @IsOptional()
    @IsString()
    @MaxLength(50)
    VENDOR_CODE?: string | null;

    @IsOptional()
    @IsString()
    @MaxLength(255)
    VENDOR_NAME?: string | null;

    @Type(() => Number)
    @IsNumber()
    @Min(0.01)
    QUANTITY: number;

    @Type(() => Number)
    @IsInt()
    @Min(1)
    BUDGET_LINE_ID: number;

    @IsOptional()
    @IsString()
    @MaxLength(10)
    REQUIRED_DATE?: string | null;

    @IsOptional()
    @IsString()
    @MaxLength(255)
    REMARKS?: string | null;
}

export class CreatePurchaseRequisitionDto {
    @Type(() => Number)
    @IsInt()
    @Min(1)
    QUOTATION_ID: number;

    @IsString()
    @IsNotEmpty()
    @MaxLength(20)
    REQUESTER_EMPNO: string;

    @IsOptional()
    @IsString()
    @MaxLength(20)
    INPUTER_EMPNO?: string;

    @IsOptional()
    @IsString()
    @MaxLength(30)
    DIV_ID?: string | null;

    @IsOptional()
    @IsString()
    @MaxLength(30)
    DEPT_ID?: string | null;

    @IsString()
    @IsNotEmpty()
    @MaxLength(30)
    COST_CENTER_ID: string;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    WAREHOUSE_ID?: number | null;

    @IsOptional()
    @IsString()
    @MaxLength(10)
    PR_DATE?: string;

    @IsString()
    @IsNotEmpty()
    @MaxLength(10)
    REQUIRED_DATE: string;

    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    @Min(0.000001)
    EXCHANGE_RATE?: number;

    @IsOptional()
    @IsString()
    @MaxLength(100)
    BUDGET_REQ_FORM_NO?: string | null;

    @IsString()
    @IsNotEmpty()
    @MaxLength(500)
    PURPOSE: string;

    @IsOptional()
    @IsString()
    REMARKS?: string | null;

    @IsArray()
    @ArrayMinSize(1)
    @ValidateNested({ each: true })
    @Type(() => CreatePurchaseRequisitionItemDto)
    items: CreatePurchaseRequisitionItemDto[];
}
