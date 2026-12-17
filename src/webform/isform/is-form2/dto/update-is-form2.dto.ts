import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsArray, IsNotEmpty, IsNumber, IsOptional, IsString } from 'class-validator';

export class UpdateIsForm2Dto {
    @ApiProperty()
    @Type(() => Number)
    @IsNumber()
    @IsNotEmpty()
    NFRMNO: number;

    @ApiProperty()
    @IsString()
    @IsNotEmpty()
    VORGNO: string;

    @ApiProperty()
    @IsString()
    @IsNotEmpty()
    CYEAR: string;

    @ApiProperty()
    @IsString()
    @IsNotEmpty()
    CYEAR2: string;

    @ApiProperty()
    @Type(() => Number)
    @IsNumber()
    @IsNotEmpty()
    NRUNNO: number;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    EMPNO?: string;

    @ApiPropertyOptional({ description: '0 = Save Draft, omit/empty = Submit for Sign-Off' })
    @IsOptional()
    @IsString()
    DRAFT?: string;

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
    @IsString()
    CHK_SCOPE?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    CHK_MOCKUP?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    CHK_LOGIC?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    CHK_DATA_SOURCE?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    CHK_ACCEPTANCE?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    REMARK?: string;

    @ApiPropertyOptional({ type: [Number] })
    @IsOptional()
    @Transform(({ value }) => {
        if (value === undefined || value === null || value === '') return undefined;
        if (Array.isArray(value)) return value.map(Number);
        try {
            const parsed = JSON.parse(value);
            return Array.isArray(parsed) ? parsed.map(Number) : [Number(parsed)];
        } catch {
            return [Number(value)];
        }
    })
    @IsArray()
    DELETE_FILES?: number[];
}
