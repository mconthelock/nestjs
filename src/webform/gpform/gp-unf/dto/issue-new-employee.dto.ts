import { Type } from 'class-transformer';
import {
    ArrayMinSize,
    IsArray,
    IsInt,
    IsNotEmpty,
    IsOptional,
    IsString,
    Min,
    ValidateNested,
} from 'class-validator';

export class IssueNewEmployeeDetailDto {
    @IsInt()
    @Min(1)
    @Type(() => Number)
    PROD_ID: number;

    @IsInt()
    @Min(1)
    @Type(() => Number)
    QTY: number;
}

export class IssueNewEmployeeDto {
    @IsString()
    @IsNotEmpty()
    REQBY: string;

    @IsString()
    @IsNotEmpty()
    INPUTBY: string;

    @IsOptional()
    @IsString()
    REMARK?: string;

    @IsArray()
    @ArrayMinSize(1)
    @ValidateNested({ each: true })
    @Type(() => IssueNewEmployeeDetailDto)
    DETAILS: IssueNewEmployeeDetailDto[];
}
