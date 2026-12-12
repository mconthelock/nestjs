import {
    IsDate,
    IsIn,
    IsNotEmpty,
    IsNumber,
    IsOptional,
    IsString,
    MaxLength,
} from 'class-validator';
import { Type } from 'class-transformer';

export const SIGNED_STATUS_VALUES = [
    'ACTIVE',
    'EXPIRING_SOON',
    'EXPIRED',
    'TERMINATED',
] as const;

export const RECORD_STATUS_VALUES = [
    'APPROVED',
    'CANCELLED',
    'INACTIVE',
    'DELETED',
] as const;

export const CONFIDENTIALITY_LEVEL_VALUES = [
    'CONFIDENTIAL',
    'SECRET',
    'TOP_SECRET',
] as const;

export const AUTH_SIGN_TYPE_VALUES = ['PRESIDENT', 'DELEGATION'] as const;

export const RENEWAL_TYPE_VALUES = ['AUTO_RENEWAL', 'NON_RENEWABLE'] as const;

export class CreateRecordDto {
    @IsOptional()
    @IsString()
    @MaxLength(30)
    CONTRACT_NO?: string;

    @IsOptional()
    @IsString()
    NFRMNO?: string;

    @IsOptional()
    @IsString()
    VORGNO?: string;

    @IsOptional()
    @IsString()
    CYEAR?: string;

    @IsOptional()
    @IsString()
    CYEAR2?: string;

    @IsOptional()
    @IsNumber()
    @Type(() => Number)
    NRUNNO?: number;

    @IsNotEmpty()
    @IsString()
    @MaxLength(500)
    CONTRACT_NAME: string;

    @IsNotEmpty()
    @IsNumber()
    @Type(() => Number)
    CONTRACT_TYPE_ID: number;

    @IsNotEmpty()
    @IsNumber()
    @Type(() => Number)
    PARTY_ID: number;

    @IsNotEmpty()
    @IsNumber()
    @Type(() => Number)
    COMPANY_ROLE_ID: number;

    @IsOptional()
    @IsIn(SIGNED_STATUS_VALUES)
    SIGNED_STATUS?: string;

    @IsOptional()
    @IsIn(RECORD_STATUS_VALUES)
    RECORD_STATUS?: string;

    @IsOptional()
    @IsIn(CONFIDENTIALITY_LEVEL_VALUES)
    CONFIDENTIALITY_LEVEL?: string;

    @IsOptional()
    @IsIn(AUTH_SIGN_TYPE_VALUES)
    AUTH_SIGN_TYPE?: string;

    @IsOptional()
    @IsString()
    DELEGATE_NAME?: string;

    @IsOptional()
    @IsString()
    DELEGATE_POSITION?: string;

    @IsOptional()
    @IsDate()
    @Type(() => Date)
    DELEGATE_DATE?: Date;

    @IsOptional()
    @IsDate()
    @Type(() => Date)
    SIGNING_DATE?: Date;

    @IsOptional()
    @IsDate()
    @Type(() => Date)
    START_DATE?: Date;

    @IsOptional()
    @IsDate()
    @Type(() => Date)
    END_DATE?: Date;

    @IsOptional()
    @IsIn(['Y', 'N'])
    IS_NO_END_DATE?: string;

    @IsOptional()
    @IsString()
    @MaxLength(100)
    CONTRACT_TERM_TEXT?: string;

    @IsOptional()
    @IsIn(RENEWAL_TYPE_VALUES)
    RENEWAL_TYPE?: string;

    @IsOptional()
    @IsNumber()
    @Type(() => Number)
    CONTRACT_VALUE?: number;

    @IsOptional()
    @IsString()
    @MaxLength(1000)
    PAYMENT_TERMS?: string;

    @IsNotEmpty()
    @IsString()
    OWNER_EMPNO: string;

    @IsOptional()
    @IsString()
    OWNER_NAME?: string;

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
    @IsString()
    OWNER_ORG_NAME?: string;

    @IsOptional()
    @IsString()
    @MaxLength(500)
    STORAGE_LOCATION?: string;

    @IsOptional()
    @IsIn(['Y', 'N'])
    HAS_ELEC_COPY?: string;

    @IsOptional()
    @IsString()
    DESCRIPTION?: string;

    @IsOptional()
    @IsString()
    APPROVED_BY?: string;

    @IsOptional()
    @IsDate()
    @Type(() => Date)
    APPROVED_AT?: Date;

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

    @IsOptional()
    @IsString()
    @MaxLength(1000)
    REMARK?: string;
}
