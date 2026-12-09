import { Type } from 'class-transformer';
import { IsDate, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class UpdatePeriodStatusDto {
    @IsString()
    @IsNotEmpty()
    STATUS: string;

    @IsOptional()
    @IsString()
    UPDATED_BY?: string;

    @IsOptional()
    @IsDate()
    @Type(() => Date)
    UPDATED_AT?: Date;
}
