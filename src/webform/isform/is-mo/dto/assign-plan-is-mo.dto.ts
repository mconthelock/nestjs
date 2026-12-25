import { IsDate, IsNumber, IsOptional, IsString } from 'class-validator';
import { Transform, Type } from 'class-transformer';

export class AssignPlanIsMoDto {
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

    @IsString()
    SUPPORT_PIC: string;

    @IsDate()
    @Transform(({ value }) => (value ? new Date(value) : undefined))
    PLAN_START_DATE: Date;

    @IsDate()
    @Transform(({ value }) => (value ? new Date(value) : undefined))
    PLAN_END_DATE: Date;

    @IsNumber()
    @Type(() => Number)
    PLAN_HOURS: number;

    @IsOptional()
    @IsString()
    SUPPORT_UPDATED_BY?: string;
}
