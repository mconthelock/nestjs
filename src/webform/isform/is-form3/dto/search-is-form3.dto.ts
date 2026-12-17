import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsNumber, IsOptional, IsString } from 'class-validator';

export class SearchIsForm3Dto {
    @ApiPropertyOptional()
    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    NFRMNO?: number;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    VORGNO?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    CYEAR?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    CYEAR2?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    NRUNNO?: number;

    @ApiPropertyOptional()
    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    REF_NFRMNO?: number;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    REF_VORGNO?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    REF_CYEAR?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    REF_CYEAR2?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    REF_NRUNNO?: number;

    @ApiPropertyOptional()
    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    REF_DEV_SEQ?: number;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    DEV_PIC?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    APPROVER_EMPNO?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    STATUS?: number;
}
