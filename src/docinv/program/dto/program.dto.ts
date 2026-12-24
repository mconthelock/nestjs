import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsNotEmpty, IsNumber, IsOptional, IsString } from 'class-validator';

export class SearchProgramDto {
    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    DIV_CODE?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    DEV_TYPE?: string;

    @ApiPropertyOptional({ description: '1=Active, 0=Inactive' })
    @IsOptional()
    @IsString()
    STATUS?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    SEARCH?: string;
}

export class CreateProgramDto {
    @ApiProperty()
    @IsString()
    @IsNotEmpty()
    PROGRAM_NAME: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    PROGRAM_CODE?: string;

    @ApiProperty()
    @IsString()
    @IsNotEmpty()
    DIV_CODE: string;

    @ApiPropertyOptional({ default: '1', description: '1=Web/Win, 2=Scheduler, 3=RPA, 4=AS400' })
    @IsOptional()
    @IsString()
    DEV_TYPE?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    DESCRIPTION?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    CREATED_BY?: string;
}

export class UpdateProgramDto {
    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    PROGRAM_NAME?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    PROGRAM_CODE?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    DIV_CODE?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    DEV_TYPE?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    DESCRIPTION?: string;

    @ApiPropertyOptional({ enum: ['0', '1'] })
    @IsOptional()
    @IsIn(['0', '1'])
    STATUS?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    UPDATED_BY?: string;
}

export class SearchModuleDto {
    @ApiPropertyOptional()
    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    PROGRAM_ID?: number;

    @ApiPropertyOptional({ description: '1=Active, 0=Inactive' })
    @IsOptional()
    @IsString()
    STATUS?: string;
}

export class CreateModuleDto {
    @ApiProperty()
    @Type(() => Number)
    @IsNumber()
    @IsNotEmpty()
    PROGRAM_ID: number;

    @ApiProperty()
    @IsString()
    @IsNotEmpty()
    MODULE_NAME: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    MODULE_CODE?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    DESCRIPTION?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    CREATED_BY?: string;
}

export class UpdateModuleDto {
    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    MODULE_NAME?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    MODULE_CODE?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    DESCRIPTION?: string;

    @ApiPropertyOptional({ enum: ['0', '1'] })
    @IsOptional()
    @IsIn(['0', '1'])
    STATUS?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    UPDATED_BY?: string;
}

export class CreateBaselineRevisionDto {
    @ApiPropertyOptional({ description: 'Optional 2-digit rev no (defaults to next sequential rev, e.g. 00)' })
    @IsOptional()
    @IsString()
    REV_NO?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    REV_MESSAGE?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    CREATED_BY?: string;
}

export class UpdateRevisionDto {
    @ApiPropertyOptional({ description: 'Revision summary / change description' })
    @IsOptional()
    @IsString()
    REV_MESSAGE?: string;

    @ApiPropertyOptional({ description: '2-digit rev no (only for baseline revisions without IS-SPEC link)' })
    @IsOptional()
    @IsString()
    REV_NO?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    UPDATED_BY?: string;
}

export class SyncFormRevisionDto {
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

    @ApiPropertyOptional({ description: 'Optional override CST if already known (1/2/3/4)' })
    @IsOptional()
    @IsString()
    CST?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    UPDATED_BY?: string;
}
