import { Type } from 'class-transformer';
import { IsNumber, IsOptional, IsString, MaxLength } from 'class-validator';

export class SavePinLayoutDto {
    @IsString()
    @MaxLength(100)
    NAME: string;

    @Type(() => Number)
    @IsNumber()
    @IsOptional()
    X?: number;

    @Type(() => Number)
    @IsNumber()
    @IsOptional()
    Y?: number;

    @Type(() => Number)
    @IsNumber()
    @IsOptional()
    Z?: number;
}
