import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
    ArrayMinSize,
    IsArray,
    IsBoolean,
    IsIn,
    IsNotEmpty,
    IsNumber,
    IsOptional,
    IsString,
    Max,
    Min,
    ValidateNested,
} from 'class-validator';
import { RoutineFrequency } from 'src/common/Entities/docinv/table/ROUTINE_TASK.entity';
import { RoutineLogStatus } from 'src/common/Entities/docinv/table/ROUTINE_LOG.entity';

export const ROUTINE_FREQUENCIES: RoutineFrequency[] = [
    'DAILY',
    'WEEKLY',
    'MONTHLY',
];

export const ROUTINE_LOG_STATUSES: RoutineLogStatus[] = [
    'DONE',
    'ISSUE',
    'SKIPPED',
];

export const ROUTINE_CATEGORIES = [
    'DAILY_OPS',
    'SERVER_BACKUP',
    'BATCH_MONITOR',
    'SECURITY_ITGC',
    'SUPPORT_STANDBY',
    'REPORTING',
    'OTHER',
] as const;

export class SearchRoutineTaskDto {
    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    SEC_CODE?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    CATEGORY?: string;

    @ApiPropertyOptional({ enum: ROUTINE_FREQUENCIES })
    @IsOptional()
    @IsIn(ROUTINE_FREQUENCIES)
    FREQUENCY?: RoutineFrequency;

    @ApiPropertyOptional({ description: 'Matches PRIMARY_EMPNO or BACKUP_EMPNO' })
    @IsOptional()
    @IsString()
    EMPNO?: string;

    @ApiPropertyOptional({ description: '1 = active only, 0 = inactive only' })
    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    IS_ACTIVE?: number;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    SEARCH?: string;
}

export class CreateRoutineTaskDto {
    @ApiPropertyOptional({ description: 'Optional unique code; auto-generated (RT-001) if omitted' })
    @IsOptional()
    @IsString()
    ROUTINE_CODE?: string;

    @ApiProperty()
    @IsString()
    @IsNotEmpty()
    TITLE: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    DESCRIPTION?: string;

    @ApiPropertyOptional({ default: 'DAILY_OPS' })
    @IsOptional()
    @IsString()
    CATEGORY?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    SEC_CODE?: string;

    @ApiPropertyOptional({ enum: ROUTINE_FREQUENCIES, default: 'DAILY' })
    @IsOptional()
    @IsIn(ROUTINE_FREQUENCIES)
    FREQUENCY?: RoutineFrequency;

    @ApiPropertyOptional({
        description: 'Comma-separated days. DAILY/WEEKLY: 1..7 (Mon=1..Sun=7), MONTHLY: 1..31',
    })
    @IsOptional()
    @IsString()
    SCHEDULE_DAYS?: string;

    @ApiPropertyOptional({ default: 0.5 })
    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    @Min(0)
    @Max(999)
    STD_HOURS?: number;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    PRIMARY_EMPNO?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    PRIMARY_NAME?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    BACKUP_EMPNO?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    BACKUP_NAME?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    EFFECTIVE_FROM?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    EFFECTIVE_TO?: string;

    @ApiPropertyOptional({ default: 1 })
    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    IS_ACTIVE?: number;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    CREATED_BY?: string;
}

export class UpdateRoutineTaskDto {
    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    ROUTINE_CODE?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    TITLE?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    DESCRIPTION?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    CATEGORY?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    SEC_CODE?: string;

    @ApiPropertyOptional({ enum: ROUTINE_FREQUENCIES })
    @IsOptional()
    @IsIn(ROUTINE_FREQUENCIES)
    FREQUENCY?: RoutineFrequency;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    SCHEDULE_DAYS?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    @Min(0)
    @Max(999)
    STD_HOURS?: number;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    PRIMARY_EMPNO?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    PRIMARY_NAME?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    BACKUP_EMPNO?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    BACKUP_NAME?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    EFFECTIVE_FROM?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    EFFECTIVE_TO?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    IS_ACTIVE?: number;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    UPDATED_BY?: string;
}

export class QueryDailyRoutineDto {
    @ApiPropertyOptional({ description: 'YYYY-MM-DD (defaults to today)' })
    @IsOptional()
    @IsString()
    WORK_DATE?: string;

    @ApiPropertyOptional({ description: 'Filter by employee (primary or backup)' })
    @IsOptional()
    @IsString()
    EMPNO?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    SEC_CODE?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    CATEGORY?: string;

    @ApiPropertyOptional({ description: 'Include active tasks even if not scheduled on WORK_DATE' })
    @IsOptional()
    @Type(() => Boolean)
    @IsBoolean()
    INCLUDE_ALL?: boolean;
}

export class CheckInRoutineDto {
    @ApiProperty()
    @Type(() => Number)
    @IsNumber()
    ROUTINE_ID: number;

    @ApiPropertyOptional({ description: 'YYYY-MM-DD (defaults to today)' })
    @IsOptional()
    @IsString()
    WORK_DATE?: string;

    @ApiProperty()
    @IsString()
    @IsNotEmpty()
    EMPNO: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    EMP_NAME?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    SEC_CODE?: string;

    @ApiPropertyOptional({ enum: ROUTINE_LOG_STATUSES, default: 'DONE' })
    @IsOptional()
    @IsIn(ROUTINE_LOG_STATUSES)
    STATUS?: RoutineLogStatus;

    @ApiPropertyOptional({
        description: 'Defaults to task STD_HOURS when DONE/ISSUE, or 0 when SKIPPED',
    })
    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    @Min(0)
    @Max(9999)
    ACTUAL_HOURS?: number;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    REMARK?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    UPDATED_BY?: string;
}

export class BulkCheckInRoutineItemDto {
    @ApiProperty()
    @Type(() => Number)
    @IsNumber()
    ROUTINE_ID: number;

    @ApiPropertyOptional({ enum: ROUTINE_LOG_STATUSES, default: 'DONE' })
    @IsOptional()
    @IsIn(ROUTINE_LOG_STATUSES)
    STATUS?: RoutineLogStatus;

    @ApiPropertyOptional()
    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    @Min(0)
    @Max(9999)
    ACTUAL_HOURS?: number;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    REMARK?: string;
}

export class BulkCheckInRoutineDto {
    @ApiPropertyOptional({ description: 'YYYY-MM-DD (defaults to today)' })
    @IsOptional()
    @IsString()
    WORK_DATE?: string;

    @ApiProperty()
    @IsString()
    @IsNotEmpty()
    EMPNO: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    EMP_NAME?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    SEC_CODE?: string;

    @ApiProperty({ type: [BulkCheckInRoutineItemDto] })
    @IsArray()
    @ArrayMinSize(1)
    @ValidateNested({ each: true })
    @Type(() => BulkCheckInRoutineItemDto)
    items: BulkCheckInRoutineItemDto[];

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    UPDATED_BY?: string;
}

export class QueryRoutineLogsDto {
    @ApiPropertyOptional({ description: 'YYYY-MM-DD' })
    @IsOptional()
    @IsString()
    FROM_DATE?: string;

    @ApiPropertyOptional({ description: 'YYYY-MM-DD' })
    @IsOptional()
    @IsString()
    TO_DATE?: string;

    @ApiPropertyOptional({ description: 'Fiscal year (Apr 1 .. Mar 31)' })
    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    FISCAL_YEAR?: number;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    EMPNO?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    SEC_CODE?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    ROUTINE_ID?: number;

    @ApiPropertyOptional({ enum: ROUTINE_LOG_STATUSES })
    @IsOptional()
    @IsIn(ROUTINE_LOG_STATUSES)
    STATUS?: RoutineLogStatus;
}
