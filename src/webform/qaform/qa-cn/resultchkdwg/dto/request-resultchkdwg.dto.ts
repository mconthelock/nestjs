import { Type } from 'class-transformer';
import { IsNotEmpty, IsNumber, IsOptional, IsString } from 'class-validator';
import { Transform } from 'class-transformer';

export class RequestResultChkDwgDto {
    @IsNotEmpty()
    @IsString()
    DWGNO: string;

    @IsOptional()
    @IsNumber()
    @Type(() => Number)
    RESULT?: number;

    @IsOptional()
    @IsString()
    REMARK?: string;

    @IsOptional()
    @Transform(({ value }) => (value === null || value === undefined ? value : String(value)))
    @IsString()
    REVNO?: string;
}
