import { Type } from 'class-transformer';
import {
    ArrayNotEmpty,
    IsArray,
    IsIn,
    IsInt,
    IsNotEmpty,
    IsOptional,
    IsString,
    Min,
    ValidateNested,
} from 'class-validator';

export class CreateUniformTransactionDetailDto {
    @IsInt()
    @Min(1)
    @Type(() => Number)
    PROD_ID: number;

    @IsOptional()
    @IsInt()
    @Min(1)
    @Type(() => Number)
    OLD_PROD_ID?: number | null;

    @IsInt()
    @Min(1)
    @Type(() => Number)
    QTY: number;
}

export class CreateUniformTransactionDto {
    @IsInt()
    @IsIn([1, 2, 3, 4, 6])
    @Type(() => Number)
    REQUEST_TYPE: number;

    @IsString()
    @IsNotEmpty()
    EMPNO: string;

    @IsString()
    @IsOptional()
    FORMNO?: string;

    @IsString()
    @IsOptional()
    TYPE_DETAIL?: string;

    @IsArray()
    @ArrayNotEmpty()
    @ValidateNested({ each: true })
    @Type(() => CreateUniformTransactionDetailDto)
    DETAILS: CreateUniformTransactionDetailDto[];
}
