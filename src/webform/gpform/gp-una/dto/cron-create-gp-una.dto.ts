import { Type } from 'class-transformer';
import { IsBoolean, IsInt, IsNotEmpty, IsOptional, IsString, Max, Min } from 'class-validator';

export class CronCreateGpUnaDto {
    @IsNotEmpty()
    @IsString()
    @Type(() => String)
    REQBY: string;

    @IsOptional()
    @IsString()
    @Type(() => String)
    INPUTBY?: string;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(2000)
    @Max(2100)
    YEAR?: number;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(12)
    MONTH?: number;

    @IsOptional()
    @IsString()
    @Type(() => String)
    REMARK?: string;

    @IsOptional()
    @IsBoolean()
    @Type(() => Boolean)
    FORCE?: boolean;
}
