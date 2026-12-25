import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsArray, IsNotEmpty, IsNumber, IsOptional, IsString, ValidateNested } from 'class-validator';

export class ChecksheetItemResultDto {
    @ApiProperty({ description: 'Checksheet item SEQ' })
    @Type(() => Number)
    @IsNumber()
    SEQ: number;

    @ApiProperty({ description: "Test result: 'PASS' | 'FAIL' | 'NA' | 'PENDING'" })
    @IsString()
    @IsNotEmpty()
    TEST_RESULT: string;

    @ApiPropertyOptional({ description: 'Actual result observed by tester' })
    @IsOptional()
    @IsString()
    ACTUAL_RESULT?: string;

    @ApiPropertyOptional({ description: 'Item remark' })
    @IsOptional()
    @IsString()
    REMARK?: string;
}

export class SubmitUatResultDto {
    @ApiProperty({ description: 'IS-UAT NFRMNO' })
    @Type(() => Number)
    @IsNumber()
    NFRMNO: number;

    @ApiProperty({ description: 'IS-UAT VORGNO' })
    @IsString()
    @IsNotEmpty()
    VORGNO: string;

    @ApiProperty({ description: 'IS-UAT CYEAR' })
    @IsString()
    @IsNotEmpty()
    CYEAR: string;

    @ApiProperty({ description: 'IS-UAT CYEAR2' })
    @IsString()
    @IsNotEmpty()
    CYEAR2: string;

    @ApiProperty({ description: 'IS-UAT NRUNNO' })
    @Type(() => Number)
    @IsNumber()
    NRUNNO: number;

    @ApiProperty({ description: 'Tester employee number' })
    @IsString()
    @IsNotEmpty()
    TESTER_EMPNO: string;

    @ApiProperty({
        description: 'Per-item checksheet results submitted by this tester',
        type: [ChecksheetItemResultDto],
    })
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => ChecksheetItemResultDto)
    RESULTS: ChecksheetItemResultDto[];

    @ApiPropertyOptional({ description: 'Overall tester remark' })
    @IsOptional()
    @IsString()
    REMARK?: string;
}
