import { Type } from 'class-transformer';
import {
    ArrayMinSize,
    IsArray,
    IsIn,
    IsInt,
    IsNotEmpty,
    IsNumber,
    IsOptional,
    IsPositive,
    IsString,
    Max,
    Min,
    ValidateNested,
} from 'class-validator';

export class DebitNoteItemDto {
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    claimSlipItemId?: number;

    @Type(() => Number)
    @IsInt()
    @Min(1)
    orddId: number;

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
    @Min(0)
    originalPoQty: number;

    @Type(() => Number)
    @IsNumber()
    @IsPositive()
    dbnQty: number;

    @IsOptional()
    @IsString()
    unit?: string;

    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    @Min(0)
    unitPrice?: number;
}

export class SaveDebitNoteDto {
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    id?: number;

    @IsOptional()
    @IsString()
    dbnNo?: string;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    nfrmno?: number;

    @IsOptional()
    @IsString()
    vorgno?: string;

    @IsOptional()
    @IsString()
    cyear?: string;

    @IsOptional()
    @IsString()
    cyear2?: string;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    nrunno?: number;

    @IsOptional()
    @IsString()
    wfFormKey?: string;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    claimSlipId?: number;

    @IsString()
    @IsNotEmpty()
    sclNo: string;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    mainCsId?: number;

    @Type(() => Number)
    @IsInt()
    ordId: number;

    @IsString()
    @IsNotEmpty()
    poNo: string;

    @IsString()
    @IsNotEmpty()
    vendorCode: string;

    @IsOptional()
    @IsString()
    invoiceNo?: string;

    @IsOptional()
    @IsString()
    vendorCnNo?: string;

    @IsOptional()
    @IsString()
    currency?: string;

    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    @Min(0)
    @Max(100)
    vatRate?: number;

    @IsOptional()
    @IsString()
    status?: string;

    @IsOptional()
    @IsString()
    reason?: string;

    @IsString()
    @IsNotEmpty()
    requesterEmpno: string;

    @IsArray()
    @ArrayMinSize(1)
    @ValidateNested({ each: true })
    @Type(() => DebitNoteItemDto)
    items: DebitNoteItemDto[];
}

export class CreateDraftFromClaimDto {
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    claimSlipId?: number;

    @IsOptional()
    @IsString()
    sclNo?: string;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    mainCsId?: number;

    @IsString()
    @IsNotEmpty()
    requesterEmpno: string;

    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    @Min(0)
    @Max(100)
    vatRate?: number;

    @IsOptional()
    @IsString()
    vendorCnNo?: string;

    @IsOptional()
    @IsString()
    reason?: string;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    nfrmno?: number;

    @IsOptional()
    @IsString()
    vorgno?: string;

    @IsOptional()
    @IsString()
    cyear?: string;

    @IsOptional()
    @IsString()
    cyear2?: string;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    nrunno?: number;

    @IsOptional()
    @IsString()
    wfFormKey?: string;
}

export class DebitNoteFlowHookDto {
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    debitNoteId?: number;

    @IsOptional()
    @IsString()
    dbnNo?: string;

    @IsOptional()
    @IsString()
    wfFormKey?: string;

    @IsIn(['APPROVED', 'REJECTED', 'RETURNED', 'CANCELLED'])
    action: 'APPROVED' | 'REJECTED' | 'RETURNED' | 'CANCELLED';

    @IsOptional()
    @IsString()
    actorEmpNo?: string;

    @IsOptional()
    @IsString()
    remark?: string;

    @IsOptional()
    @IsArray()
    @IsString({ each: true })
    accNotifyEmails?: string[];
}
