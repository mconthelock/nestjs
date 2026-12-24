import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
    IsBoolean,
    IsIn,
    IsInt,
    IsOptional,
    IsString,
    Max,
    Min,
} from 'class-validator';

export class ListGitlabProjectsDto {
    @ApiPropertyOptional({ description: 'Search keyword for project name or path' })
    @IsOptional()
    @IsString()
    search?: string;

    @ApiPropertyOptional({ description: 'Number of results per page (1-100)', default: 50 })
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(100)
    per_page?: number = 50;

    @ApiPropertyOptional({
        description: 'Limit to projects the token owner is a member of',
        default: true,
    })
    @IsOptional()
    @Transform(({ value }) => {
        if (value === undefined || value === null || value === '') return true;
        if (typeof value === 'boolean') return value;
        return String(value).toLowerCase() !== 'false';
    })
    @IsBoolean()
    membership?: boolean = true;
}

export class ListGitlabMergeRequestsDto {
    @ApiPropertyOptional({
        description: 'Merge Request state filter',
        enum: ['merged', 'opened', 'closed', 'all'],
        default: 'merged',
    })
    @IsOptional()
    @IsIn(['merged', 'opened', 'closed', 'all'])
    state?: 'merged' | 'opened' | 'closed' | 'all' = 'merged';

    @ApiPropertyOptional({ description: 'Search keyword for MR title/description' })
    @IsOptional()
    @IsString()
    search?: string;

    @ApiPropertyOptional({ description: 'Number of results per page (1-100)', default: 30 })
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(100)
    per_page?: number = 30;
}
