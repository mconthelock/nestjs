import {
    IsBoolean,
    IsNotEmpty,
    IsNumber,
    IsOptional,
    IsString,
    Max,
    MaxLength,
    Min,
    ValidateIf,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { PickType } from '@nestjs/swagger';
import { doactionFlowDto } from 'src/webform/flow/dto/doaction-flow.dto';
import { ToBoolean } from 'src/common/utils/transform';

export class CreateFormDto {
    @IsOptional()
    @IsNumber()
    @Type(() => Number)
    AMEC_SDS_ID?: number;

    @IsNotEmpty()
    @IsString()
    @Type(() => String)
    OWNERCODE: string;

    @IsNotEmpty()
    @IsString()
    @Type(() => String)
    CHEMICAL_NAME: string;

    @IsNotEmpty()
    @IsString()
    @Type(() => String)
    @MaxLength(512)
    USED_FOR: string;

    @IsNotEmpty()
    @Transform(({ value }) => (Array.isArray(value) ? value.join('|') : value))
    @MaxLength(512)
    @IsString()
    @Type(() => String)
    USED_AREA: string;

    @IsNotEmpty()
    @Transform(({ value }) => (Array.isArray(value) ? value.join('|') : value))
    @MaxLength(128)
    @IsString()
    @Type(() => String)
    KEEPING_POINT: string;

    @IsNotEmpty()
    @IsNumber()
    @Type(() => Number)
    QTY: number;

    @IsNotEmpty()
    @IsNumber()
    @Type(() => Number)
    QUANTITY_KG: number;

    @IsNotEmpty()
    @IsNumber()
    @Type(() => Number)
    QUANTITY_TYPE: number;

    @IsNotEmpty()
    @IsNumber()
    @Type(() => Number)
    NEW_CHEMICAL: number;

    @IsNotEmpty()
    @IsString()
    @Type(() => String)
    USER_CREATE: string;
}

export class ModifyDto extends PickType(CreateFormDto, [
    'AMEC_SDS_ID',
    'CHEMICAL_NAME',
    'OWNERCODE',
    'USED_FOR',
    'USED_AREA',
    'KEEPING_POINT',
    'USER_CREATE',
] as const) {
    @IsNotEmpty()
    @Transform(({ value }) => (Array.isArray(value) ? value.join('|') : value))
    @MaxLength(512)
    @IsString()
    @Type(() => String)
    USER_CONTROL: string;
}

export class CancelDto extends PickType(ModifyDto, [
    'AMEC_SDS_ID',
    'CHEMICAL_NAME',
    'OWNERCODE',
    'USED_FOR',
    'USED_AREA',
    'USER_CREATE',
] as const) {
    @IsNotEmpty()
    @Transform(({ value }) => (Array.isArray(value) ? value.join('|') : value))
    @MaxLength(512)
    @IsString()
    @Type(() => String)
    REASON_CANCEL: string;
}

export class ApproveDto extends doactionFlowDto {
    @IsNotEmpty()
    @IsString()
    @Type(() => String)
    CEXTDATA_APV: string;

    // safety 1
    @ValidateIf((o) => o.CEXTDATA_APV === '00' && o.NEW_CHEMICAL === true)
    @IsNotEmpty()
    @IsString()
    @Type(() => String)
    BP: string;

    @ValidateIf((o) => o.CEXTDATA_APV === '00')
    @IsNotEmpty()
    @IsString()
    @Type(() => String)
    EFC: string;

    @ValidateIf((o) => o.CEXTDATA_APV === '00')
    @IsNotEmpty()
    @IsBoolean()
    @ToBoolean()
    NEW_CHEMICAL: boolean;

    // efc
    @ValidateIf((o) => o.CEXTDATA_APV === '02')
    @IsNotEmpty()
    @IsNumber()
    @Type(() => Number)
    EFC_WASTE: number;

    @ValidateIf((o) => o.CEXTDATA_APV === '02')
    @IsNotEmpty()
    @IsNumber()
    @Type(() => Number)
    EFC_RESULT: number;

    @ValidateIf((o) => o.CEXTDATA_APV === '02' && o.EFC_RESULT === 0)
    @IsNotEmpty()
    @IsString()
    @Type(() => String)
    EFC_REASON: string;

    // bp
    @ValidateIf((o) => o.CEXTDATA_APV === '04')
    @IsNotEmpty()
    @IsString()
    @Type(() => String)
    PUR_CODE: string;

    @ValidateIf((o) => o.CEXTDATA_APV === '04')
    @IsNotEmpty()
    @IsString()
    @Type(() => String)
    PUR_INCHARGE: string;

    @ValidateIf((o) => o.CEXTDATA_APV === '04')
    @IsOptional()
    @IsString()
    @Type(() => String)
    PRODUCT_CODE?: string;

    @ValidateIf((o) => o.CEXTDATA_APV === '04')
    @IsNotEmpty()
    @IsString()
    @Type(() => String)
    VENDOR: string;

    @ValidateIf((o) => o.CEXTDATA_APV === '04')
    @IsNotEmpty()
    @IsString()
    @Type(() => String)
    VENDOR_NAME: string;

    @ValidateIf((o) => o.CEXTDATA_APV === '04')
    @IsNotEmpty()
    @IsString()
    @Type(() => String)
    VENDOR_TAX_NO: string;

    @ValidateIf((o) => o.CEXTDATA_APV === '04')
    @IsNotEmpty()
    @IsString()
    @Type(() => String)
    VENDOR_ADDRESS: string;

    @ValidateIf((o) => o.CEXTDATA_APV === '04')
    @IsNotEmpty()
    @IsString()
    @Type(() => String)
    PACKING_UNIT: string;

    @ValidateIf((o) => o.CEXTDATA_APV === '04')
    @IsNotEmpty()
    @IsString()
    @Type(() => String)
    PACKING_MATERIAL: string;

    @ValidateIf((o) => o.CEXTDATA_APV === '04')
    @IsNotEmpty()
    @IsString()
    @Type(() => String)
    PACKING_TYPE: string;

    @ValidateIf((o) => o.CEXTDATA_APV === '04' && o.PACKING_TYPE === 'other')
    @IsNotEmpty()
    @IsString()
    @Type(() => String)
    PACKING_TYPE_OTHER: string;

    @ValidateIf((o) => o.CEXTDATA_APV === '06')
    @IsNotEmpty()
    @IsString()
    @Type(() => String)
    LAW: string;

    @ValidateIf((o) => o.CEXTDATA_APV === '06')
    @IsNotEmpty()
    @IsNumber()
    @Type(() => Number)
    HEALTH: number;

    @ValidateIf((o) => o.CEXTDATA_APV === '06' && o.HEALTH === 1)
    @IsNotEmpty()
    @IsString()
    @Type(() => String)
    BEI: string;

    @ValidateIf((o) => o.CEXTDATA_APV === '06')
    @IsNotEmpty()
    @IsNumber()
    @Type(() => Number)
    ENVIRONMENT: number;

    @ValidateIf((o) => o.CEXTDATA_APV === '06' && o.ENVIRONMENT === 1)
    @IsNotEmpty()
    @IsString()
    @Type(() => String)
    EVM_PARAMETER: string;

    @ValidateIf((o) => o.CEXTDATA_APV === '06')
    @IsNotEmpty()
    @IsNumber()
    @Type(() => Number)
    PPE: number;

    @ValidateIf((o) => o.CEXTDATA_APV === '06' && o.PPE === 1)
    @Transform(({ value }) => (Array.isArray(value) ? value.join('|') : value))
    @IsNotEmpty()
    @IsString()
    @Type(() => String)
    PPE_EQUIPMENT: string;

    @ValidateIf((o) => o.CEXTDATA_APV === '06')
    @IsNotEmpty()
    @IsNumber()
    @Type(() => Number)
    SPECIAL_CONTROLLER: number;

    @ValidateIf((o) => o.CEXTDATA_APV === '06')
    @Transform(({ value }) => (Array.isArray(value) ? value.join('|') : value))
    @IsNotEmpty()
    @IsString()
    @Type(() => String)
    FIRE_EQUIPMENT: string;

    @ValidateIf((o) => o.CEXTDATA_APV === '06')
    @IsNotEmpty()
    @IsNumber()
    @Type(() => Number)
    CLASS: number;

    @ValidateIf((o) => o.CEXTDATA_APV === '06')
    @IsNotEmpty()
    @IsNumber()
    @Type(() => Number)
    HAZARDOUS: number;

    @ValidateIf((o) => o.CEXTDATA_APV === '06')
    @IsNotEmpty()
    @IsNumber()
    @Type(() => Number)
    CARCINOGENS: number;

    @ValidateIf((o) => o.CEXTDATA_APV === '06' && o.CARCINOGENS === 1)
    @IsNotEmpty()
    @IsString()
    @Type(() => String)
    CARCINOGENS_DETAIL: string;

    @ValidateIf((o) => o.CEXTDATA_APV === '06' && o.CARCINOGENS === 1)
    @IsNotEmpty()
    @IsNumber()
    @Type(() => Number)
    CARCINOGENS_TYPE: number;

    @ValidateIf((o) => o.CEXTDATA_APV === '06' && o.HAZARDOUS === 1)
    @IsNotEmpty()
    @IsString()
    @Type(() => String)
    CAS_NO: string;

    @ValidateIf((o) => o.CEXTDATA_APV === '06' && o.HAZARDOUS === 1)
    @IsNotEmpty()
    @IsString()
    @Type(() => String)
    SUBSTANCE_NAME: string;

    @ValidateIf((o) => o.CEXTDATA_APV === '06' && o.HAZARDOUS === 1)
    @IsNotEmpty()
    @IsNumber()
    @Max(100)
    @Min(0)
    @Type(() => Number)
    SUBSTANCE_WEIGHT: number;

    @ValidateIf((o) => o.CEXTDATA_APV === '06' && o.HAZARDOUS === 1)
    @IsNotEmpty()
    @IsNumber()
    @Type(() => Number)
    SUBSTANCE_TYPE: number;

    @IsOptional()
    @IsNumber({}, { each: true })
    @Type(() => Number)
    DELETE_FILES?: number[];
}
