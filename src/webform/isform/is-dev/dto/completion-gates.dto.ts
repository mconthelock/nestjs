import { IsNumber, IsOptional, IsString } from 'class-validator';
import { Type } from 'class-transformer';

export class CompletionGatesDto {
    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    REF_NFRMNO?: number;

    @IsOptional()
    @IsString()
    REF_VORGNO?: string;

    @IsOptional()
    @IsString()
    REF_CYEAR?: string;

    @IsOptional()
    @IsString()
    REF_CYEAR2?: string;

    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    REF_NRUNNO?: number;

    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    NFRMNO?: number;

    @IsOptional()
    @IsString()
    VORGNO?: string;

    @IsOptional()
    @IsString()
    CYEAR?: string;

    @IsOptional()
    @IsString()
    CYEAR2?: string;

    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    NRUNNO?: number;

    @IsOptional()
    @IsString()
    DEV_PIC?: string;
}
