import { IsNumber, IsOptional, IsString } from 'class-validator';
import { Type } from 'class-transformer';

export class SearchGpUnfDto {
    @IsOptional()
    @IsNumber()
    @Type(() => Number)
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
    @IsNumber()
    @Type(() => Number)
    NRUNNO?: number;

    @IsOptional()
    @IsString()
    REQUEST_TYPE?: string;

    @IsOptional()
    @IsString()
    EMP_INPUT?: string;

    @IsOptional()
    @IsString()
    EMP_REQUEST?: string;

    @IsOptional()
    @IsString()
    CONFIRMED?: string;
}
