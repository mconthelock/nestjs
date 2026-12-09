import { Type } from 'class-transformer';
import { IsDate, IsNumber, IsOptional, IsString } from 'class-validator';

export class createSchdDto {
    @Type(() => Date)
    @IsDate()
    PLANDATE: Date;

    @IsString()
    TASKNAME: string;

    @Type(() => Date)
    @IsDate()
    @IsOptional()
    STARTDATE: Date;

    @Type(() => Date)
    @IsDate()
    @IsOptional()
    FINISHDATE: Date;

    @Type(() => Number)
    @IsNumber()
    STATUS: number;

    @Type(() => Date)
    @IsDate()
    @IsOptional()
    CREATEAT: Date;

    @IsString()
    @IsOptional()
    CREATEBY: string;

    @Type(() => Date)
    @IsDate()
    @IsOptional()
    UPDATEAT: Date;

    @IsString()
    @IsOptional()
    UPDATEBY: string;
}
