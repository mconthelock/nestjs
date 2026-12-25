import { IsNumber, IsOptional, IsString } from 'class-validator';
import { Type } from 'class-transformer';

export class SearchIsMoDto {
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
    @IsNumber()
    @Type(() => Number)
    REQ_TYPE?: number;

    @IsOptional()
    @IsNumber()
    @Type(() => Number)
    PRIORITY?: number;

    @IsOptional()
    @IsNumber()
    @Type(() => Number)
    STATUS?: number;

    @IsOptional()
    @IsString()
    COMPUTER_NAME?: string;

    @IsOptional()
    @IsString()
    REQ_PIC?: string;

    @IsOptional()
    @IsString()
    SUPPORT_PIC?: string;

    @IsOptional()
    @IsString()
    EMPNO?: string;
}
