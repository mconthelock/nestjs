import { Type } from 'class-transformer';
import {
    ArrayMinSize,
    IsArray,
    IsDateString,
    IsIn,
    IsInt,
    IsNumber,
    IsOptional,
    IsString,
    MaxLength,
    Min,
    ValidateNested,
} from 'class-validator';

export class ClaimSlipItemInputDto {
    @IsOptional()
    @IsInt()
    @Min(1)
    orddId?: number | null;

    @IsOptional()
    @IsInt()
    poLineNo?: number;

    @IsOptional()
    @IsIn(['LABOR', 'FREIGHT', 'ASSEMBLY_PART', 'OTHER'])
    itemCategory?: 'LABOR' | 'FREIGHT' | 'ASSEMBLY_PART' | 'OTHER';

    @IsOptional()
    @IsString()
    @MaxLength(50)
    itemCode?: string;

    @IsOptional()
    @IsString()
    @MaxLength(256)
    itemDesc?: string;

    @IsOptional()
    @IsNumber()
    @Min(0)
    receivedQty?: number;

    @IsNumber()
    @Min(0.0001)
    rejectQty: number;

    @IsOptional()
    @IsString()
    @MaxLength(20)
    unit?: string;

    @IsOptional()
    @IsNumber()
    @Min(0)
    unitPrice?: number | null;

    @IsOptional()
    @IsString()
    @MaxLength(10)
    currency?: string;

    @IsOptional()
    @IsString()
    @MaxLength(50)
    troubleCode?: string;

    @IsOptional()
    @IsString()
    @MaxLength(50)
    modelCode?: string;

    @IsOptional()
    @IsString()
    @MaxLength(1000)
    defectDetail?: string;
}

export class SaveClaimSlipDto {
    @IsOptional()
    @IsInt()
    id?: number;

    @IsOptional()
    @IsString()
    @MaxLength(50)
    sclNo?: string;

    @IsOptional()
    @IsInt()
    nfrmno?: number;

    @IsOptional()
    @IsString()
    @MaxLength(20)
    vorgno?: string;

    @IsOptional()
    @IsString()
    @MaxLength(10)
    cyear?: string;

    @IsOptional()
    @IsString()
    @MaxLength(10)
    cyear2?: string;

    @IsOptional()
    @IsInt()
    nrunno?: number;

    @IsOptional()
    @IsString()
    @MaxLength(80)
    wfFormKey?: string;

    @IsOptional()
    @IsIn(['PO', 'MANUAL'])
    claimMode?: 'PO' | 'MANUAL';

    @IsOptional()
    @IsInt()
    @Min(1)
    ordId?: number | null;

    @IsOptional()
    @IsString()
    @MaxLength(32)
    poNo?: string | null;

    @IsString()
    @MaxLength(20)
    vendorCode: string;

    @IsOptional()
    @IsString()
    @MaxLength(10)
    currency?: string;

    @IsOptional()
    @IsString()
    @MaxLength(100)
    invoiceNo?: string;

    @IsOptional()
    @IsString()
    @MaxLength(20)
    deptCode?: string;

    @IsOptional()
    @IsIn(['DRAFT', 'PENDING_APPROVAL'])
    status?: 'DRAFT' | 'PENDING_APPROVAL';

    @IsOptional()
    @IsString()
    @MaxLength(500)
    amecOpinion?: string;

    @IsOptional()
    @IsString()
    @MaxLength(1000)
    remark?: string;

    @IsString()
    @MaxLength(20)
    requesterEmpno: string;

    @IsArray()
    @ArrayMinSize(1)
    @ValidateNested({ each: true })
    @Type(() => ClaimSlipItemInputDto)
    items: ClaimSlipItemInputDto[];
}

export class ClaimItemPriceInputDto {
    @IsInt()
    @Min(1)
    itemId: number;

    @IsNumber()
    @Min(0)
    unitPrice: number;

    @IsOptional()
    @IsString()
    @MaxLength(10)
    currency?: string;
}

export class UpdateClaimPricingDto {
    @IsOptional()
    @IsString()
    @MaxLength(20)
    actorEmpNo?: string;

    @IsArray()
    @ArrayMinSize(1)
    @ValidateNested({ each: true })
    @Type(() => ClaimItemPriceInputDto)
    items: ClaimItemPriceInputDto[];
}

export class ClaimFlowHookDto {
    @IsOptional()
    @IsInt()
    claimSlipId?: number;

    @IsOptional()
    @IsString()
    @MaxLength(80)
    wfFormKey?: string;

    @IsOptional()
    @IsString()
    @MaxLength(50)
    sclNo?: string;

    @IsIn(['APPROVED', 'REJECTED', 'RETURNED', 'CANCELLED'])
    action: 'APPROVED' | 'REJECTED' | 'RETURNED' | 'CANCELLED';

    @IsOptional()
    @IsString()
    @MaxLength(20)
    actorEmpNo?: string;

    @IsOptional()
    @IsString()
    @MaxLength(1000)
    remark?: string;

    @IsOptional()
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => ClaimItemPriceInputDto)
    itemPrices?: ClaimItemPriceInputDto[];

    @IsOptional()
    @IsArray()
    attachments?: Array<{
        fileName: string;
        originalName: string;
        fileSize?: string;
        fileType?: string;
    }>;
}

export class ScmVendorResponseDto {
    @IsOptional()
    @IsInt()
    mainCsId?: number;

    @IsOptional()
    @IsString()
    @MaxLength(50)
    mainCsNum?: string;

    @IsOptional()
    @IsString()
    @MaxLength(50)
    sclNo?: string;

    @IsIn(['ACCEPT', 'REJECT'])
    decision: 'ACCEPT' | 'REJECT';

    @IsOptional()
    @IsInt()
    supplierStatus?: number;

    @IsOptional()
    @IsIn(['REPLACEMENT', 'DEBIT_NOTE'])
    resolutionType?: 'REPLACEMENT' | 'DEBIT_NOTE';

    @IsOptional()
    @IsDateString()
    replacementDate?: string | null;

    @IsOptional()
    @IsString()
    causeTrouble?: string | null;

    @IsOptional()
    @IsString()
    preventiveMeasures?: string | null;

    @IsOptional()
    @IsString()
    rejectOpinion?: string | null;
}
