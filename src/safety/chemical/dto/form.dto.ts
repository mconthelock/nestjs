import {
    IsBoolean,
    IsNotEmpty,
    IsNumber,
    IsOptional,
    IsString,
    MaxLength,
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

    @ValidateIf((o) => o.CEXTDATA_APV === '02')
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
    @IsNotEmpty()
    @IsString()
    @Type(() => String)
    PRODUCT_CODE: string;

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

    @IsOptional()
    @IsNumber({}, { each: true })
    @Type(() => Number)
    DELETE_FILES?: number[];
}
