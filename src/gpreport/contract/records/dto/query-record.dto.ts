import { IsDate, IsIn, IsNumber, IsOptional, IsString } from 'class-validator';
import { Type } from 'class-transformer';
import {
    CONFIDENTIALITY_LEVEL_VALUES,
    RECORD_STATUS_VALUES,
    SIGNED_STATUS_VALUES,
} from './create-record.dto';

export class QueryRecordDto {
    @IsOptional()
    @IsString()
    search?: string;

    @IsOptional()
    @IsIn(SIGNED_STATUS_VALUES)
    SIGNED_STATUS?: string;

    @IsOptional()
    @IsIn([...RECORD_STATUS_VALUES, 'ALL'])
    RECORD_STATUS?: string;

    @IsOptional()
    @IsNumber()
    @Type(() => Number)
    CONTRACT_TYPE_ID?: number;

    @IsOptional()
    @IsNumber()
    @Type(() => Number)
    PARTY_ID?: number;

    @IsOptional()
    @IsNumber()
    @Type(() => Number)
    COMPANY_ROLE_ID?: number;

    @IsOptional()
    @IsIn(CONFIDENTIALITY_LEVEL_VALUES)
    CONFIDENTIALITY_LEVEL?: string;

    @IsOptional()
    @IsString()
    OWNER_EMPNO?: string;

    @IsOptional()
    @IsString()
    OWNER_SEC_CODE?: string;

    @IsOptional()
    @IsString()
    OWNER_DEPT_CODE?: string;

    @IsOptional()
    @IsString()
    OWNER_DIV_CODE?: string;

    @IsOptional()
    @IsDate()
    @Type(() => Date)
    START_DATE_FROM?: Date;

    @IsOptional()
    @IsDate()
    @Type(() => Date)
    START_DATE_TO?: Date;

    @IsOptional()
    @IsDate()
    @Type(() => Date)
    END_DATE_FROM?: Date;

    @IsOptional()
    @IsDate()
    @Type(() => Date)
    END_DATE_TO?: Date;

    @IsOptional()
    @IsIn(['Y', 'N'])
    INCLUDE_EXPIRED_ONLY_5Y?: string;
}
