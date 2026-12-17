import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsNotEmpty, IsNumber, IsOptional, IsString } from 'class-validator';

export class AutoCreateIsForm3Dto {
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

    @ApiPropertyOptional({
        description: 'Optional specific ISDEV_DEVELOPER.DEV_SEQ to create FORM-3 for',
    })
    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    REF_DEV_SEQ?: number;

    @ApiPropertyOptional({ description: 'Approver employee number who will update schedule' })
    @IsOptional()
    @IsString()
    APPROVER_EMPNO?: string;

    @ApiPropertyOptional({ description: 'User who triggered the creation' })
    @IsOptional()
    @IsString()
    CREATED_BY?: string;
}
