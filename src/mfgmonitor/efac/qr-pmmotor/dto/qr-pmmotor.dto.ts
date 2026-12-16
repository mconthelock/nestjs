import { IsNotEmpty, IsOptional, IsString, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

export class QrPmmotorLabelDataDto {
    @IsNotEmpty()
    @IsString()
    @Type(() => String)
    P08PROD: string;

    @IsOptional()
    @IsString()
    @Type(() => String)
    P08PRI?: string;

    @IsOptional()
    @IsString()
    @Type(() => String)
    P08ORD?: string;
}

export class QrPmmotorDto {
    @IsNotEmpty()
    @IsString()
    @Type(() => String)
    TYPE: string;

    @IsNotEmpty()
    @IsString()
    @Type(() => String)
    PROD: string;

    @IsNotEmpty()
    @IsString()
    @Type(() => String)
    PERIOD: string;

    @IsNotEmpty()
    @IsString()
    @Type(() => String)
    ORDERNO: string;

    @IsNotEmpty()
    @IsString()
    @Type(() => String)
    SERIALNO: string;

    @IsNotEmpty()
    @IsString()
    @Type(() => String)
    DWG: string;

    @IsNotEmpty()
    @IsString()
    @Type(() => String)
    MODEL: string;

    @IsOptional()
    @IsString()
    @Type(() => String)
    DETAIL?: string;

    @IsNotEmpty()
    @IsString()
    @Type(() => String)
    ITEMNO: string;
}

export class PrintQrPmmotorDto {
    @IsNotEmpty()
    @ValidateNested({ each: true })
    @Type(() => QrPmmotorDto)
    DATA: QrPmmotorDto[];

    @IsNotEmpty()
    @IsString()
    @Type(() => String)
    EMPNO: string;
}
