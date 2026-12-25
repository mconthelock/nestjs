import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
    IsArray,
    IsIn,
    IsNotEmpty,
    IsNumber,
    IsOptional,
    IsString,
    Max,
    Min,
    ValidateNested,
} from 'class-validator';
import {
    SpecialProjectPriority,
    SpecialProjectStatus,
} from 'src/common/Entities/docinv/table/SPECIAL_PROJECT.entity';

export const SPECIAL_PROJECT_STATUSES: SpecialProjectStatus[] = [
    'NOT_STARTED',
    'ONGOING',
    'COMPLETED',
    'HOLD',
    'CANCELED',
];

export const SPECIAL_PROJECT_PRIORITIES: SpecialProjectPriority[] = [
    'LOW',
    'MEDIUM',
    'HIGH',
    'CRITICAL',
];

export class SearchSpecialProjectDto {
    @ApiPropertyOptional()
    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    FISCAL_YEAR?: number;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    SEC_CODE?: string;

    @ApiPropertyOptional({ enum: SPECIAL_PROJECT_STATUSES })
    @IsOptional()
    @IsIn(SPECIAL_PROJECT_STATUSES)
    STATUS?: SpecialProjectStatus;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    CATEGORY?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    OWNER_EMPNO?: string;

    @ApiPropertyOptional({ description: 'Matches OWNER_EMPNO or any task PIC_EMPNO' })
    @IsOptional()
    @IsString()
    PIC_EMPNO?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    SEARCH?: string;
}

export class CreateSpecialProjectTaskDto {
    @ApiPropertyOptional()
    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    TASK_SEQ?: number;

    @ApiProperty()
    @IsString()
    @IsNotEmpty()
    TASK_NAME: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    TASK_DETAIL?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    PIC_EMPNO?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    PIC_NAME?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    SEC_CODE?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    PLAN_START_DATE?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    PLAN_END_DATE?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    @Min(0)
    PLAN_HOURS?: number;

    @ApiPropertyOptional()
    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    @Min(0)
    @Max(100)
    PROGRESS_PCT?: number;

    @ApiPropertyOptional({ enum: SPECIAL_PROJECT_STATUSES })
    @IsOptional()
    @IsIn(SPECIAL_PROJECT_STATUSES)
    STATUS?: SpecialProjectStatus;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    CREATED_BY?: string;
}

export class UpdateSpecialProjectTaskDto {
    @ApiPropertyOptional()
    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    TASK_SEQ?: number;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    TASK_NAME?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    TASK_DETAIL?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    PIC_EMPNO?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    PIC_NAME?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    SEC_CODE?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    PLAN_START_DATE?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    PLAN_END_DATE?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    ACTUAL_START_DATE?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    ACTUAL_END_DATE?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    @Min(0)
    PLAN_HOURS?: number;

    @ApiPropertyOptional()
    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    @Min(0)
    @Max(100)
    PROGRESS_PCT?: number;

    @ApiPropertyOptional({ enum: SPECIAL_PROJECT_STATUSES })
    @IsOptional()
    @IsIn(SPECIAL_PROJECT_STATUSES)
    STATUS?: SpecialProjectStatus;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    UPDATED_BY?: string;
}

export class CreateSpecialProjectDto {
    @ApiPropertyOptional({ description: 'Auto-generated as SP-YYYY-NNN if omitted' })
    @IsOptional()
    @IsString()
    PROJECT_CODE?: string;

    @ApiProperty()
    @Type(() => Number)
    @IsNumber()
    @IsNotEmpty()
    FISCAL_YEAR: number;

    @ApiProperty()
    @IsString()
    @IsNotEmpty()
    PROJECT_NAME: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    DESCRIPTION?: string;

    @ApiPropertyOptional({ default: 'INFRA' })
    @IsOptional()
    @IsString()
    CATEGORY?: string;

    @ApiPropertyOptional({ enum: SPECIAL_PROJECT_PRIORITIES, default: 'MEDIUM' })
    @IsOptional()
    @IsIn(SPECIAL_PROJECT_PRIORITIES)
    PRIORITY?: SpecialProjectPriority;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    SEC_CODE?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    OWNER_EMPNO?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    OWNER_NAME?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    PLAN_START_DATE?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    PLAN_END_DATE?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    @Min(0)
    PLAN_HOURS?: number;

    @ApiPropertyOptional({ enum: SPECIAL_PROJECT_STATUSES, default: 'NOT_STARTED' })
    @IsOptional()
    @IsIn(SPECIAL_PROJECT_STATUSES)
    STATUS?: SpecialProjectStatus;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    REMARK?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    CREATED_BY?: string;

    @ApiPropertyOptional({ type: [CreateSpecialProjectTaskDto] })
    @IsOptional()
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => CreateSpecialProjectTaskDto)
    tasks?: CreateSpecialProjectTaskDto[];
}

export class UpdateSpecialProjectDto {
    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    PROJECT_CODE?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    FISCAL_YEAR?: number;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    PROJECT_NAME?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    DESCRIPTION?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    CATEGORY?: string;

    @ApiPropertyOptional({ enum: SPECIAL_PROJECT_PRIORITIES })
    @IsOptional()
    @IsIn(SPECIAL_PROJECT_PRIORITIES)
    PRIORITY?: SpecialProjectPriority;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    SEC_CODE?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    OWNER_EMPNO?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    OWNER_NAME?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    PLAN_START_DATE?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    PLAN_END_DATE?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    ACTUAL_START_DATE?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    ACTUAL_END_DATE?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    @Min(0)
    PLAN_HOURS?: number;

    @ApiPropertyOptional()
    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    @Min(0)
    @Max(100)
    PROGRESS_PCT?: number;

    @ApiPropertyOptional({ enum: SPECIAL_PROJECT_STATUSES })
    @IsOptional()
    @IsIn(SPECIAL_PROJECT_STATUSES)
    STATUS?: SpecialProjectStatus;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    REMARK?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    UPDATED_BY?: string;
}

export class CreateSpecialProjectLogDto {
    @ApiPropertyOptional()
    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    TASK_ID?: number;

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

    @ApiProperty({ description: 'YYYY-MM-DD' })
    @IsString()
    @IsNotEmpty()
    WORK_DATE: string;

    @ApiProperty()
    @Type(() => Number)
    @IsNumber()
    @Min(0.1)
    @Max(24)
    HOURS_SPENT: number;

    @ApiPropertyOptional({ description: 'Updated progress % (0-100) for the task or project' })
    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    @Min(0)
    @Max(100)
    PROGRESS_PCT?: number;

    @ApiProperty()
    @IsString()
    @IsNotEmpty()
    WORK_DETAIL: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    CREATED_BY?: string;
}

export class UpdateSpecialProjectLogDto {
    @ApiPropertyOptional()
    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    TASK_ID?: number | null;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    EMPNO?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    EMP_NAME?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    SEC_CODE?: string;

    @ApiPropertyOptional({ description: 'YYYY-MM-DD' })
    @IsOptional()
    @IsString()
    WORK_DATE?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    @Min(0.1)
    @Max(24)
    HOURS_SPENT?: number;

    @ApiPropertyOptional()
    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    @Min(0)
    @Max(100)
    PROGRESS_PCT?: number;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    WORK_DETAIL?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    UPDATED_BY?: string;
}
