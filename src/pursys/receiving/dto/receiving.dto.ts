import { Type } from 'class-transformer';
import {
    ArrayMinSize,
    IsArray,
    IsIn,
    IsInt,
    IsNotEmpty,
    IsNumber,
    IsOptional,
    IsString,
    ValidateNested,
} from 'class-validator';

export class SearchReceivingDto {
    @IsOptional()
    @IsString()
    dateFrom?: string;

    @IsOptional()
    @IsString()
    dateTo?: string;

    @IsOptional()
    @IsString()
    sourceSystem?: string;

    @IsOptional()
    @IsString()
    warehouseCode?: string;

    @IsOptional()
    @IsString()
    handoverStatus?: string;

    @IsOptional()
    poStatus?: number | string;

    @IsOptional()
    @IsString()
    deptCode?: string;

    @IsOptional()
    @IsString()
    keyword?: string;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    page?: number;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    limit?: number;
}

export class WhReceivingEventItemDto {
    @IsOptional()
    @IsIn(['GOODS_RECEIVED', 'HANDOVER_UPDATED'])
    eventType?: 'GOODS_RECEIVED' | 'HANDOVER_UPDATED';

    @IsString()
    @IsNotEmpty()
    sourceTxId: string;

    @IsString()
    @IsNotEmpty()
    poNo: string;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    ordId?: number;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    orddId?: number;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    poLineNo?: number;

    @IsString()
    @IsNotEmpty()
    itemCode: string;

    @IsOptional()
    @IsString()
    itemDesc?: string;

    @Type(() => Number)
    @IsNumber()
    qty: number;

    @IsOptional()
    @IsString()
    unit?: string;

    @IsOptional()
    @IsString()
    warehouseCode?: string;

    @IsOptional()
    @IsString()
    locationCode?: string;

    @IsOptional()
    @IsString()
    lotNo?: string;

    @IsOptional()
    @IsString()
    invoiceNo?: string;

    @IsOptional()
    @IsString()
    docNo?: string;

    @IsOptional()
    @IsString()
    handoverStatus?: string;

    @IsOptional()
    @IsString()
    receivedAt?: string;

    @IsOptional()
    @IsString()
    recordedBy?: string;

    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    unitPrice?: number;

    @IsOptional()
    @IsString()
    currency?: string;
}

export class WhReceivingEventsDto {
    @IsArray()
    @ArrayMinSize(1)
    @ValidateNested({ each: true })
    @Type(() => WhReceivingEventItemDto)
    events: WhReceivingEventItemDto[];

    @IsOptional()
    @IsString()
    actorEmpNo?: string;
}
