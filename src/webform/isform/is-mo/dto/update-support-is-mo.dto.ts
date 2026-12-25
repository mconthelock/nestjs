import { IsDate, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { Transform, Type } from 'class-transformer';

export class UpdateSupportIsMoDto {
    @IsNumber()
    @Type(() => Number)
    NFRMNO: number;

    @IsString()
    VORGNO: string;

    @IsString()
    CYEAR: string;

    @IsString()
    CYEAR2: string;

    @IsNumber()
    @Type(() => Number)
    NRUNNO: number;

    @IsOptional()
    @IsString()
    SUPPORT_PIC?: string;

    @IsOptional()
    @IsNumber()
    @Type(() => Number)
    SUPPORT_STATUS?: number;

    @IsOptional()
    @IsString()
    ROOT_CAUSE?: string;

    @IsOptional()
    @IsString()
    ACTION_TAKEN?: string;

    @IsOptional()
    @IsDate()
    @Transform(({ value }) => (value ? new Date(value) : undefined))
    ACTUAL_START_DATE?: Date;

    @IsOptional()
    @IsDate()
    @Transform(({ value }) => (value ? new Date(value) : undefined))
    ACTUAL_END_DATE?: Date;

    @IsOptional()
    @Transform(({ value }) =>
        value === '' || value === null || value === undefined ? undefined : Number(value),
    )
    @IsNumber()
    @Min(0)
    PLAN_HOURS?: number;

    @IsOptional()
    @Transform(({ value }) =>
        value === '' || value === null || value === undefined ? undefined : Number(value),
    )
    @IsNumber()
    @Min(0)
    ACTUAL_HOURS?: number;

    @IsOptional()
    @IsString()
    SUPPORT_UPDATED_BY?: string;
}
