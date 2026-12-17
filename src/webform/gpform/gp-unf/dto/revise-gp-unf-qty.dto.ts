import { Type } from 'class-transformer';
import {
    ArrayMinSize,
    IsArray,
    IsInt,
    IsNotEmpty,
    IsNumber,
    IsString,
    Min,
    ValidateNested,
} from 'class-validator';

export class ReviseGpUnfDetailItemDto {
    @IsInt()
    @Min(1)
    @Type(() => Number)
    URD_ID: number;

    @IsInt()
    @Min(0)
    @Type(() => Number)
    QTY: number;
}

export class ReviseGpUnfQtyDto {
    @IsNumber()
    @Type(() => Number)
    NFRMNO: number;

    @IsString()
    @IsNotEmpty()
    VORGNO: string;

    @IsString()
    @IsNotEmpty()
    CYEAR: string;

    @IsString()
    @IsNotEmpty()
    CYEAR2: string;

    @IsNumber()
    @Type(() => Number)
    NRUNNO: number;

    @IsArray()
    @ArrayMinSize(1)
    @ValidateNested({ each: true })
    @Type(() => ReviseGpUnfDetailItemDto)
    DETAILS: ReviseGpUnfDetailItemDto[];
}
