import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsNotEmpty, IsNumber, IsOptional, IsString } from 'class-validator';

export class GetPreDraftIsForm2Dto {
    @ApiProperty()
    @Type(() => Number)
    @IsNumber()
    @IsNotEmpty()
    REF_NFRMNO: number;

    @ApiProperty()
    @IsString()
    @IsNotEmpty()
    REF_VORGNO: string;

    @ApiProperty()
    @IsString()
    @IsNotEmpty()
    REF_CYEAR: string;

    @ApiProperty()
    @IsString()
    @IsNotEmpty()
    REF_CYEAR2: string;

    @ApiProperty()
    @Type(() => Number)
    @IsNumber()
    @IsNotEmpty()
    REF_NRUNNO: number;
}

export class SavePreDraftIsForm2Dto extends GetPreDraftIsForm2Dto {
    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    SA_EMPNO?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    EMPNO?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    UPDATEBY?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    SCOPE_IN?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    SCOPE_OUT?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    INPUT_SPEC?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    PROCESS_SPEC?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    OUTPUT_SPEC?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    PERMISSION_SPEC?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    ACCEPTANCE_CRITERIA?: string;

    @ApiPropertyOptional()
    @IsOptional()
    CHK_SCOPE?: string | number | boolean;

    @ApiPropertyOptional()
    @IsOptional()
    CHK_MOCKUP?: string | number | boolean;

    @ApiPropertyOptional()
    @IsOptional()
    CHK_LOGIC?: string | number | boolean;

    @ApiPropertyOptional()
    @IsOptional()
    CHK_DATA_SOURCE?: string | number | boolean;

    @ApiPropertyOptional()
    @IsOptional()
    CHK_ACCEPTANCE?: string | number | boolean;
}
