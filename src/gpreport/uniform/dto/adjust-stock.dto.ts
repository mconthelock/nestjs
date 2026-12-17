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

export class AdjustUniformStockItemDto {
    @IsInt()
    @Min(1)
    @Type(() => Number)
    PROD_ID: number;

    @IsInt()
    @Min(0)
    @Type(() => Number)
    QTY: number;
}

export class AdjustUniformStockDto {
    @IsString()
    @IsIn(['RECEIVE', 'ADJUST'])
    ACTION: 'RECEIVE' | 'ADJUST';

    @IsString()
    @IsNotEmpty()
    EMPNO: string;

    @IsString()
    @IsOptional()
    REMARK?: string;

    @IsArray()
    @ArrayNotEmpty()
    @ValidateNested({ each: true })
    @Type(() => AdjustUniformStockItemDto)
    ITEMS: AdjustUniformStockItemDto[];
}
