import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
    IsArray,
    IsNotEmpty,
    IsNumber,
    IsOptional,
    IsString,
    ValidateNested,
} from 'class-validator';

export class ActualBenefitItemDto {
    @ApiProperty()
    @Type(() => Number)
    @IsNumber()
    BENEFIT_TYPE: number;

    @ApiPropertyOptional()
    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    EST_BENEFIT_KBAHT?: number;

    @ApiProperty()
    @Type(() => Number)
    @IsNumber()
    ACTUAL_BENEFIT_KBAHT: number;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    REMARK?: string;
}

export class SaveIsForm4Dto {
    @ApiProperty()
    @IsNotEmpty()
    @Type(() => Number)
    @IsNumber()
    NFRMNO: number;

    @ApiProperty()
    @IsNotEmpty()
    @IsString()
    VORGNO: string;

    @ApiProperty()
    @IsNotEmpty()
    @IsString()
    CYEAR: string;

    @ApiProperty()
    @IsNotEmpty()
    @IsString()
    CYEAR2: string;

    @ApiProperty()
    @IsNotEmpty()
    @Type(() => Number)
    @IsNumber()
    NRUNNO: number;

    @ApiPropertyOptional({ type: [ActualBenefitItemDto] })
    @IsOptional()
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => ActualBenefitItemDto)
    actualBenefits?: ActualBenefitItemDto[];

    @ApiPropertyOptional()
    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    ACTUAL_BENEFIT_KBAHT?: number;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    EVALUATION_RESULT?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    ACTUAL_USAGE_NOTE?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    REMARK?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    EMPNO?: string;

    @ApiPropertyOptional({ description: 'approve | return | reject' })
    @IsOptional()
    @IsString()
    ACTION?: string;
}
