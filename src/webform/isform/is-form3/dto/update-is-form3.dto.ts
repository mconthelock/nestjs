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
import { ScheduleItemDto } from './schedule-item.dto';

export class UpdateIsForm3Dto {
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

    @ApiPropertyOptional({ description: 'Employee number performing the update' })
    @IsOptional()
    @IsString()
    EMPNO?: string;

    @ApiPropertyOptional({ description: '0 = Save Draft, omit/empty = Submit to flow' })
    @IsOptional()
    @IsString()
    DRAFT?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    DEV_TITLE?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    APPROVER_EMPNO?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    REMARK?: string;

    @ApiPropertyOptional({ type: [ScheduleItemDto] })
    @IsOptional()
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => ScheduleItemDto)
    schedules?: ScheduleItemDto[];
}
