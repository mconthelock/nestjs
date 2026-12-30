import { Type } from 'class-transformer';
import {
    ArrayMinSize,
    IsArray,
    IsEnum,
    IsInt,
    IsNumber,
    IsOptional,
    IsString,
    MaxLength,
    Min,
    ValidateNested,
} from 'class-validator';
import { PrLogSourceApp } from 'src/common/Entities/pursys/table/PURCHASE_REQUISITION_LOGS.entity';
import { CreatePurchaseRequisitionItemDto } from './create-purchase-requisition.dto';

export class UpdatePurchaseRequisitionDto {
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    VERSION?: number;

    @IsOptional()
    @IsString()
    @MaxLength(20)
    ACTOR_EMPNO?: string;

    @IsOptional()
    @IsEnum(PrLogSourceApp)
    SOURCE_APP?: PrLogSourceApp;

    @IsOptional()
    @IsString()
    @MaxLength(30)
    DIV_ID?: string | null;

    @IsOptional()
    @IsString()
    @MaxLength(30)
    DEPT_ID?: string | null;

    @IsOptional()
    @IsString()
    @MaxLength(30)
    COST_CENTER_ID?: string;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    WAREHOUSE_ID?: number | null;

    @IsOptional()
    @IsString()
    @MaxLength(10)
    REQUIRED_DATE?: string;

    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    @Min(0.000001)
    EXCHANGE_RATE?: number;

    @IsOptional()
    @IsString()
    @MaxLength(100)
    BUDGET_REQ_FORM_NO?: string | null;

    @IsOptional()
    @IsString()
    @MaxLength(500)
    PURPOSE?: string;

    @IsOptional()
    @IsString()
    REMARKS?: string | null;

    @IsOptional()
    @IsArray()
    @ArrayMinSize(1)
    @ValidateNested({ each: true })
    @Type(() => CreatePurchaseRequisitionItemDto)
    items?: CreatePurchaseRequisitionItemDto[];
}
