import { IsNotEmpty, IsNumber, IsOptional, IsString, MaxLength } from 'class-validator';
import { Transform, Type } from 'class-transformer';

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
