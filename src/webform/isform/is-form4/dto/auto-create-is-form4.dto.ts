import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsNotEmpty, IsNumber, IsOptional, IsString } from 'class-validator';

export class AutoCreateIsForm4Dto {
    @ApiProperty()
    @IsNotEmpty()
    @Type(() => Number)
    @IsNumber()
    REF_NFRMNO: number;

    @ApiProperty()
    @IsNotEmpty()
    @IsString()
    REF_VORGNO: string;

    @ApiProperty()
    @IsNotEmpty()
    @IsString()
    REF_CYEAR: string;

    @ApiProperty()
    @IsNotEmpty()
    @IsString()
    REF_CYEAR2: string;

    @ApiProperty()
    @IsNotEmpty()
    @Type(() => Number)
    @IsNumber()
    REF_NRUNNO: number;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    CREATED_BY?: string;
}
