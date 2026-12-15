import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsNotEmpty, IsNumber, IsOptional, IsString } from 'class-validator';

export class ListMeetingIsForm2Dto {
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
    @Type(() => Number)
    @IsNumber()
    F1_NFRMNO?: number;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    F1_VORGNO?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    F1_CYEAR?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    F1_CYEAR2?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    F1_NRUNNO?: number;
}

export class AddMeetingIsForm2Dto extends ListMeetingIsForm2Dto {
    @ApiProperty()
    @IsString()
    @IsNotEmpty()
    MEETING_DATE: string;

    @ApiPropertyOptional({ default: 'SPEC' })
    @IsOptional()
    @IsString()
    MEETING_TYPE?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    ATTENDEES?: string;

    @ApiProperty()
    @IsString()
    @IsNotEmpty()
    SUMMARY: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    CREATED_BY?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    FILE_NAME?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    FILE_CODE?: string;
}
