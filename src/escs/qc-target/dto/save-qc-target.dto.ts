import { Type } from 'class-transformer';
import { IsInt, IsNumber, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class SaveQcTargetDto {
    @Type(() => Number)
    @IsInt()
    @IsOptional()
    ID?: number;

    @IsString()
    @MaxLength(10)
    SSEC: string;

    // ปี ค.ศ. ของ target เช่น 2026 (บังคับ)
    @Type(() => Number)
    @IsInt()
    @Min(2000)
    @Max(2100)
    FYEAR: number;

    @Type(() => Number)
    @IsNumber()
    REJECT_TARGET: number;

    @Type(() => Number)
    @IsNumber()
    REJECT_LOSS: number;

    @Type(() => Number)
    @IsNumber()
    DAILY_TARGET: number;

    @Type(() => Number)
    @IsNumber()
    DAILY_LOSS: number;

    @Type(() => Number)
    @IsNumber()
    TROUBLE_TARGET: number;

    @Type(() => Number)
    @IsNumber()
    TROUBLE_LOSS: number;
}
