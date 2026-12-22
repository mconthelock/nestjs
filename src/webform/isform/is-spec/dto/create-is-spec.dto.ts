import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsNotEmpty, IsNumber, IsOptional, IsString } from 'class-validator';

export class CreateIsSpecDto {
    @ApiPropertyOptional({ description: 'IS-SPEC form master NNO (resolved from FORMMST if omitted)' })
    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    NFRMNO?: number;

    @ApiPropertyOptional({ description: 'IS-SPEC form master VORGNO (resolved from FORMMST if omitted)' })
    @IsOptional()
    @IsString()
    VORGNO?: string;

    @ApiPropertyOptional({ description: 'IS-SPEC form master CYEAR (resolved from FORMMST if omitted)' })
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

    @ApiPropertyOptional({ description: 'Reviewer / Requester employee no (bound to approval step 19)' })
    @IsOptional()
    @IsString()
    REVIEWER?: string;

    @ApiPropertyOptional({ description: 'Specification document title (required when submitting)' })
    @IsOptional()
    @IsString()
    SPEC_TITLE?: string;

    @ApiPropertyOptional({
        description: 'Development type: 1=Web/Win, 2=Scheduler, 3=RPA, 4=AS400',
        default: '1',
    })
    @IsOptional()
    @IsString()
    DEV_TYPE?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    DIV_CODE?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    PROGRAM_ID?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    PROGRAM_NAME?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    MODULE_ID?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    MODULE_NAME?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    MODULE_REV?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    REV_MESSAGE?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    REMARK?: string;
}
