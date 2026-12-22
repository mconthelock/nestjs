import { IsNotEmpty, IsNumber, IsOptional, IsString } from 'class-validator';
import { Type } from 'class-transformer';

export class PostponeIsDevDto {
    @Type(() => Number)
    @IsNumber()
    NFRMNO: number;

    @IsString()
    @IsNotEmpty()
    VORGNO: string;

    @IsString()
    @IsNotEmpty()
    CYEAR: string;

    @IsString()
    @IsNotEmpty()
    CYEAR2: string;

    @Type(() => Number)
    @IsNumber()
    NRUNNO: number;

    @IsString()
    @IsNotEmpty()
    POSTPONE_REASON: string;

    @IsOptional()
    @IsString()
    POSTPONE_BY?: string;
}
