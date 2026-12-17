import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsArray, IsNotEmpty, IsNumber, IsOptional, IsString, ValidateNested } from 'class-validator';

export class PreDraftScheduleRowDto {
    @ApiPropertyOptional()
    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    SEQ_NO?: number;

    @ApiProperty()
    @IsString()
    @IsNotEmpty()
    START_DATE: string;

    @ApiProperty()
    @IsString()
    @IsNotEmpty()
    END_DATE: string;

    @ApiProperty()
    @IsString()
    @IsNotEmpty()
    TASK_DETAIL: string;

    @ApiProperty()
    @Type(() => Number)
    @IsNumber()
    PLAN_HOURS: number;

    @ApiPropertyOptional()
    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    ACTUAL_HOURS?: number;

    @ApiPropertyOptional({ description: 'TODO | IN_PROGRESS | DONE' })
    @IsOptional()
    @IsString()
    TASK_STATUS?: string;

    @ApiPropertyOptional({ description: '0-100' })
    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    PROGRESS?: number;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    REMARK?: string;
}

export class GetPreDraftIsForm3Dto {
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
}

export class SavePreDraftIsForm3Dto extends GetPreDraftIsForm3Dto {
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

    @ApiProperty()
    @IsString()
    @IsNotEmpty()
    DEV_PIC: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    EMPNO?: string;

    @ApiProperty({ type: [PreDraftScheduleRowDto] })
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => PreDraftScheduleRowDto)
    schedules: PreDraftScheduleRowDto[];
}
