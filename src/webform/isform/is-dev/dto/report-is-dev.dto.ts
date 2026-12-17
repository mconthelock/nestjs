import { IsOptional, IsString, IsNumber, IsArray } from 'class-validator';
import { Type, Transform } from 'class-transformer';

const toNumberArray = ({ value }: { value: unknown }) => {
    if (value === undefined || value === null || value === '') return undefined;
    const arr = Array.isArray(value) ? value : [value];
    return arr
        .map((v) => Number(v))
        .filter((v) => Number.isFinite(v));
};

const toStringArray = ({ value }: { value: unknown }) => {
    if (value === undefined || value === null || value === '') return undefined;
    const arr = Array.isArray(value) ? value : [value];
    return arr
        .map((v) => String(v).trim())
        .filter((v) => v.length > 0);
};

export class ReportIsDevDto {
    @IsString()
    EMPNO: string;

    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    PLANYEAR?: number;

    @IsOptional()
    @Transform(toNumberArray)
    @IsArray()
    CATEGORY?: number[];

    @IsOptional()
    @Transform(toNumberArray)
    @IsArray()
    JOBTYPE?: number[];

    @IsOptional()
    @Transform(toNumberArray)
    @IsArray()
    STATUS?: number[];

    @IsOptional()
    @Transform(toStringArray)
    @IsArray()
    CST?: string[];

    @IsOptional()
    @IsString()
    SDIVCODE?: string;

    @IsOptional()
    @IsString()
    SDEPCODE?: string;

    @IsOptional()
    @IsString()
    DEV_PIC?: string;

    @IsOptional()
    @IsString()
    DATE_FROM?: string;

    @IsOptional()
    @IsString()
    DATE_TO?: string;

    @IsOptional()
    @IsString()
    KEYWORD?: string;

    @IsOptional()
    @IsString()
    SPEC_STATUS?: string;
}
