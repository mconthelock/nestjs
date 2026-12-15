import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsNotEmpty, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class ScheduleItemDto {
    @ApiPropertyOptional({ description: 'Sequence number (auto-assigned if omitted)' })
    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    SEQ_NO?: number;

    @ApiProperty({ description: 'Task start date (YYYY-MM-DD)' })
    @IsNotEmpty()
    START_DATE: string | Date;

    @ApiProperty({ description: 'Task end date (YYYY-MM-DD)' })
    @IsNotEmpty()
    END_DATE: string | Date;

    @ApiProperty({ description: 'Task / work description' })
    @IsString()
    @IsNotEmpty()
    TASK_DETAIL: string;

    @ApiProperty({ description: 'Planned hours for this task' })
    @Type(() => Number)
    @IsNumber()
    @Min(0.01)
    PLAN_HOURS: number;

    @ApiPropertyOptional({ description: 'Actual hours spent' })
    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    @Min(0)
    ACTUAL_HOURS?: number;

    @ApiPropertyOptional({ description: 'TODO | IN_PROGRESS | DONE' })
    @IsOptional()
    @IsString()
    TASK_STATUS?: string;

    @ApiPropertyOptional({ description: 'Task completion percentage (0-100)' })
    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    @Min(0)
    PROGRESS?: number;

    @ApiPropertyOptional({ description: 'Remark for this schedule item' })
    @IsOptional()
    @IsString()
    REMARK?: string;
}
