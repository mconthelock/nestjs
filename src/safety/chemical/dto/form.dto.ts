import {
    IsNotEmpty,
    IsNumber,
    IsOptional,
    IsString,
    MaxLength,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { PickType } from '@nestjs/swagger';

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
