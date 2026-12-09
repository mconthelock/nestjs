import { Transform, Type } from 'class-transformer';
import {
    IsDate,
    IsIn,
    IsInt,
    IsNotEmpty,
    IsOptional,
    IsString,
    Max,
    MaxLength,
    Min,
} from 'class-validator';

const emptyStringToNull = ({ value }: { value: unknown }) => {
    if (typeof value === 'string' && value.trim() === '') {
        return null;
    }
    return value;
};

const booleanOrNumberToFlag = ({ value }: { value: unknown }) => {
    if (typeof value === 'boolean') {
        return value ? 1 : 0;
    }
    return value;
};

export class CreatePeriodDto {
    @IsString()
    @IsNotEmpty()
    @MaxLength(50)
    PERIOD_CODE: string;

    @IsString()
    @IsNotEmpty()
    @MaxLength(250)
    PERIOD_NAME: string;

    @IsString()
    @IsIn(['360', 'HR'])
    EVALUATION_TYPE: string;

    @IsInt()
    @Min(2000)
    @Max(2100)
    @Type(() => Number)
    EVAL_YEAR: number;

    @IsOptional()
    @Transform(emptyStringToNull)
    @IsString()
    @MaxLength(1000)
    DESCRIPTION?: string | null;

    @IsOptional()
    @Transform(emptyStringToNull)
    NOMINATION_START_DATE?: string | Date | null;

    @IsOptional()
    @Transform(emptyStringToNull)
    NOMINATION_END_DATE?: string | Date | null;

    @IsNotEmpty()
    START_DATE: string | Date;

    @IsNotEmpty()
    END_DATE: string | Date;

    @IsOptional()
    @Transform(emptyStringToNull)
    RESULT_ANNOUNCE_DATE?: string | Date | null;

    @IsOptional()
    @IsInt()
    @Min(0)
    @Max(30)
    @Type(() => Number)
    REMIND_BEFORE_DAYS?: number;

    @IsOptional()
    @Transform(booleanOrNumberToFlag)
    @IsIn([0, 1])
    @Type(() => Number)
    ALLOW_DRAFT?: number;

    @IsOptional()
    @Transform(booleanOrNumberToFlag)
    @IsIn([0, 1])
    @Type(() => Number)
    ALLOW_EDIT_BEFORE_CLOSE?: number;

    @IsOptional()
    @Transform(booleanOrNumberToFlag)
    @IsIn([0, 1])
    @Type(() => Number)
    AUTO_NOTIFY?: number;

    @IsOptional()
    @IsInt()
    @Min(1)
    @Type(() => Number)
    MIN_ANON_RESPONDENTS?: number;

    @IsOptional()
    @IsString()
    @IsIn(['DRAFT', 'ACTIVE', 'CLOSED'])
    STATUS?: string;

    @IsOptional()
    @IsString()
    CREATED_BY?: string;

    @IsOptional()
    @IsDate()
    @Type(() => Date)
    CREATED_AT?: Date;

    @IsOptional()
    @IsString()
    UPDATED_BY?: string;

    @IsOptional()
    @IsDate()
    @Type(() => Date)
    UPDATED_AT?: Date;
}
