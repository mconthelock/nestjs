import { Type } from 'class-transformer';
import { IsInt, IsNumber, IsOptional, IsString, MaxLength } from 'class-validator';

export class SaveQcTargetDto {
    @IsString()
    @MaxLength(10)
    SSEC: string;

    @Type(() => Number)
    @IsNumber()
    REJECT_TARGER: number;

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
