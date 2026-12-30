import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import {
    PrApprovalGroup,
    PurchaseRequisitionStatus,
} from 'src/common/Entities/pursys/table/PURCHASE_REQUISITIONS.entity';

export class QueryPurchaseRequisitionDto {
    @IsOptional()
    @IsEnum(PurchaseRequisitionStatus)
    status?: PurchaseRequisitionStatus;

    @IsOptional()
    @IsEnum(PrApprovalGroup)
    approvalGroup?: PrApprovalGroup;

    @IsOptional()
    @IsString()
    @MaxLength(20)
    requesterEmpno?: string;

    @IsOptional()
    @IsString()
    @MaxLength(50)
    vendorCode?: string;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    quotationId?: number;

    @IsOptional()
    @IsString()
    @MaxLength(30)
    costCenterId?: string;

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
    @MaxLength(10)
    dateFrom?: string;

    @IsOptional()
    @IsString()
    @MaxLength(10)
    dateTo?: string;

    @IsOptional()
    @IsString()
    @MaxLength(100)
    search?: string;
}
