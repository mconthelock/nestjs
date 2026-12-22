import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsNumber, IsOptional, IsString } from 'class-validator';

export class SearchIsSpecDto {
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
    @IsString()
    DEV_PIC?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    REVIEWER?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    DEV_TYPE?: string;
}
