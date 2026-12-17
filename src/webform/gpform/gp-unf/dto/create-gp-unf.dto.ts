import {
    IsString,
    IsNumber,
    IsOptional,
    IsArray,
    ArrayMinSize,
    ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateGpUnfDetailItemDto {
    @IsNumber()
    @Type(() => Number)
    UNIFORM_CATEGORY: number;

    @IsNumber()
    @Type(() => Number)
    UNIFORM_TYPE: number;

    @IsOptional()
    @IsNumber()
    @Type(() => Number)
    UNIFORM_OLD_TYPE?: number;

    @IsNumber()
    @Type(() => Number)
    QTY: number;

    @IsOptional()
    @IsNumber()
    @Type(() => Number)
    REQUEST_TYPE?: number;
}

export class CreateGpUnfDto {
    @IsOptional()
    @IsNumber()
    @Type(() => Number)
    NFRMNO?: number;

    @IsOptional()
    @IsString()
    VORGNO?: string;

    @IsOptional()
    @IsString()
    CYEAR?: string;

    @IsString()
    REQBY: string;

    @IsString()
    INPUTBY: string;

    @IsOptional()
    @IsString()
    REMARK?: string;

    @IsString()
    REQUEST_TYPE: string;

    @IsOptional()
    @IsString()
    JOB?: string;

    @IsOptional()
    @IsString()
    ATTACH_FILE?: string;

    @IsOptional()
    @IsString()
    ADDRESS?: string;

    @IsOptional()
    @IsString()
    AGREE_SARARY?: string;

    @IsOptional()
    @IsString()
    CONFIRMED?: string;

    @IsArray()
    @ArrayMinSize(1)
    @ValidateNested({ each: true })
    @Type(() => CreateGpUnfDetailItemDto)
    DETAILS: CreateGpUnfDetailItemDto[];
}
