import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsNotEmpty, IsNumber, IsOptional, IsString } from 'class-validator';

export class AutoCreateIsForm2Dto {
    @ApiProperty({ description: 'Reference FORM-1 NFRMNO' })
    @Type(() => Number)
    @IsNumber()
    @IsNotEmpty()
    REF_NFRMNO: number;

    @ApiProperty({ description: 'Reference FORM-1 VORGNO' })
    @IsString()
    @IsNotEmpty()
    REF_VORGNO: string;

    @ApiProperty({ description: 'Reference FORM-1 CYEAR' })
    @IsString()
    @IsNotEmpty()
    REF_CYEAR: string;

    @ApiProperty({ description: 'Reference FORM-1 CYEAR2' })
    @IsString()
    @IsNotEmpty()
    REF_CYEAR2: string;

    @ApiProperty({ description: 'Reference FORM-1 NRUNNO' })
    @Type(() => Number)
    @IsNumber()
    @IsNotEmpty()
    REF_NRUNNO: number;

    @ApiPropertyOptional({ description: 'IS Approver / Leader employee number' })
    @IsOptional()
    @IsString()
    APPROVER_EMPNO?: string;

    @ApiPropertyOptional({ description: 'User who triggered creation' })
    @IsOptional()
    @IsString()
    CREATED_BY?: string;
}
