import { Type } from 'class-transformer';
import {
    IsDate,
    IsIn,
    IsNotEmpty,
    IsOptional,
    IsString,
} from 'class-validator';

export class CreatePositionConfigDto {
    @IsString()
    @IsNotEmpty()
    POSITION_CODE: string;

    @IsString()
    @IsNotEmpty()
    POSITION_NAME: string;

    @IsOptional()
    @IsIn([0, 1])
    @Type(() => Number)
    HAS_SUBORDINATE?: number;

    @IsOptional()
    @IsIn([0, 1])
    @Type(() => Number)
    IS_ACTIVE?: number;

    @IsOptional()
    @IsString()
    CREATED_BY?: string;

    @IsOptional()
    @IsDate()
    @Type(() => Date)
    CREATED_AT?: Date;

    @IsOptional()
    @IsString()
    UPDATED_BY?: string;

    @IsOptional()
    @IsDate()
    @Type(() => Date)
    UPDATED_AT?: Date;
}
