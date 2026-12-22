import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsNotEmpty, IsNumber, IsOptional, IsString } from 'class-validator';

export class CreateIsUatDto {
    @ApiPropertyOptional({ description: 'IS-UAT form master NNO (resolved from FORMMST if omitted)' })
    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    NFRMNO?: number;

    @ApiPropertyOptional({ description: 'IS-UAT form master VORGNO (resolved from FORMMST if omitted)' })
    @IsOptional()
    @IsString()
    VORGNO?: string;

    @ApiPropertyOptional({ description: 'IS-UAT form master CYEAR (resolved from FORMMST if omitted)' })
    @IsOptional()
    @IsString()
    CYEAR?: string;

    @ApiPropertyOptional({ description: 'Requester employee no (defaults to DEV_PIC / INPUTBY)' })
    @IsOptional()
    @IsString()
    REQBY?: string;

    @ApiPropertyOptional({ description: 'Inputter employee no (defaults to REQBY / DEV_PIC)' })
    @IsOptional()
    @IsString()
    INPUTBY?: string;

    @ApiPropertyOptional({
        description: "Set '0' or '1' to save as Draft (FORM.CST = '0'); omit to submit into approval flow",
    })
    @IsOptional()
    @IsString()
    DRAFT?: string;

    @ApiProperty({ description: 'Parent FORM-1 NFRMNO' })
    @Type(() => Number)
    @IsNumber()
    @IsNotEmpty()
    REF_NFRMNO: number;

    @ApiProperty({ description: 'Parent FORM-1 VORGNO' })
    @IsString()
    @IsNotEmpty()
    REF_VORGNO: string;

    @ApiProperty({ description: 'Parent FORM-1 CYEAR' })
    @IsString()
    @IsNotEmpty()
    REF_CYEAR: string;

    @ApiProperty({ description: 'Parent FORM-1 CYEAR2' })
    @IsString()
    @IsNotEmpty()
    REF_CYEAR2: string;

    @ApiProperty({ description: 'Parent FORM-1 NRUNNO' })
    @Type(() => Number)
    @IsNumber()
    @IsNotEmpty()
    REF_NRUNNO: number;

    @ApiPropertyOptional({ description: 'Assigned developer employee no' })
    @IsOptional()
    @IsString()
    DEV_PIC?: string;

    @ApiPropertyOptional({ description: 'Developer sequence in ISDEV_DEVELOPER' })
    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    DEV_SEQ?: number;

    @ApiPropertyOptional({ description: 'Optional linked FORM-3 NFRMNO' })
    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    F3_NFRMNO?: number;

    @ApiPropertyOptional({ description: 'Optional linked FORM-3 VORGNO' })
    @IsOptional()
    @IsString()
    F3_VORGNO?: string;

    @ApiPropertyOptional({ description: 'Optional linked FORM-3 CYEAR' })
    @IsOptional()
    @IsString()
    F3_CYEAR?: string;

    @ApiPropertyOptional({ description: 'Optional linked FORM-3 CYEAR2' })
    @IsOptional()
    @IsString()
    F3_CYEAR2?: string;

    @ApiPropertyOptional({ description: 'Optional linked FORM-3 NRUNNO' })
    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    F3_NRUNNO?: number;

    @ApiPropertyOptional({ description: 'UAT title / scope (required when submitting)' })
    @IsOptional()
    @IsString()
    UAT_TITLE?: string;

    @ApiPropertyOptional({ description: 'Test environment / URL' })
    @IsOptional()
    @IsString()
    TEST_ENV?: string;

    @ApiPropertyOptional({ description: 'UAT start date (YYYY-MM-DD)' })
    @IsOptional()
    @IsString()
    UAT_START_DATE?: string;

    @ApiPropertyOptional({ description: 'UAT target end date (YYYY-MM-DD)' })
    @IsOptional()
    @IsString()
    UAT_END_DATE?: string;

    @ApiPropertyOptional({
        description:
            'Selected tester employee numbers (JSON array string, string[], or comma-separated). Creates one approval flow row per tester.',
    })
    @IsOptional()
    TESTERS?: string | string[];

    @ApiPropertyOptional({ description: 'Referenced IS-SPEC form numbers (JSON array string or string[])' })
    @IsOptional()
    SPEC_REFS?: string | string[];

    @ApiPropertyOptional({
        description:
            'Checksheet test items with main topic & subtopic structure (JSON array string or object[])',
    })
    @IsOptional()
    CHECKSHEET_ITEMS?: string | Record<string, any>[];

    @ApiPropertyOptional({ description: 'Test instruction / remark' })
    @IsOptional()
    @IsString()
    REMARK?: string;
}
