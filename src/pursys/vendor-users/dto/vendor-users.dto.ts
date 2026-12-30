import {
    IsEmail,
    IsInt,
    IsNotEmpty,
    IsOptional,
    IsString,
    MaxLength,
} from 'class-validator';
import { Type } from 'class-transformer';

export class SearchVendorUsersDto {
    @IsOptional()
    @IsString()
    search?: string;

    @IsOptional()
    @IsString()
    VND_CODE?: string;

    @IsOptional()
    @IsString()
    vendorCode?: string;

    @IsOptional()
    status?: number | string;
}

export class CreateVendorUserRequestDto {
    @IsNotEmpty()
    @IsString()
    @MaxLength(20)
    VND_CODE: string;

    @IsOptional()
    @IsString()
    @MaxLength(255)
    VND_NAME?: string;

    @IsNotEmpty()
    @IsString()
    @MaxLength(150)
    USER_NAME: string;

    @IsNotEmpty()
    @IsString()
    @MaxLength(50)
    USER_LOGIN: string;

    @IsNotEmpty()
    @IsEmail()
    @MaxLength(150)
    USER_EMAIL: string;

    @IsOptional()
    @IsString()
    @MaxLength(50)
    USER_PHONE?: string;

    @IsOptional()
    @IsString()
    @MaxLength(100)
    USER_ROLE?: string;

    @IsOptional()
    @IsString()
    @MaxLength(20)
    USER_STATUS?: string;

    @IsOptional()
    @IsString()
    @MaxLength(500)
    REMARK?: string;

    @IsNotEmpty()
    @IsString()
    @MaxLength(20)
    REQUESTER_EMPNO: string;
}

export class UpdateVendorUserRequestDto {
    @IsOptional()
    @IsString()
    @MaxLength(20)
    VND_CODE?: string;

    @IsOptional()
    @IsString()
    @MaxLength(255)
    VND_NAME?: string;

    @IsOptional()
    @IsString()
    @MaxLength(150)
    USER_NAME?: string;

    @IsOptional()
    @IsString()
    @MaxLength(50)
    USER_LOGIN?: string;

    @IsOptional()
    @IsEmail()
    @MaxLength(150)
    USER_EMAIL?: string;

    @IsOptional()
    @IsString()
    @MaxLength(50)
    USER_PHONE?: string;

    @IsOptional()
    @IsString()
    @MaxLength(100)
    USER_ROLE?: string;

    @IsOptional()
    @IsString()
    @MaxLength(20)
    USER_STATUS?: string;

    @IsOptional()
    @IsString()
    @MaxLength(500)
    REMARK?: string;

    @IsNotEmpty()
    @IsString()
    @MaxLength(20)
    REQUESTER_EMPNO: string;
}

export class DeleteVendorUserRequestDto {
    @IsOptional()
    @IsString()
    @MaxLength(500)
    REMARK?: string;

    @IsNotEmpty()
    @IsString()
    @MaxLength(20)
    REQUESTER_EMPNO: string;
}

export class SearchVendorUserRequestsDto {
    @IsOptional()
    @IsString()
    STATUS?: string;

    @IsOptional()
    @IsString()
    ACTION_TYPE?: string;

    @IsOptional()
    @IsString()
    VND_CODE?: string;

    @IsOptional()
    @IsString()
    REQUESTER_EMPNO?: string;
}

export class VendorUserFormKeyDto {
    @Type(() => Number)
    @IsInt()
    NFRMNO: number;

    @IsNotEmpty()
    @IsString()
    VORGNO: string;

    @IsNotEmpty()
    @IsString()
    CYEAR: string;

    @IsNotEmpty()
    @IsString()
    CYEAR2: string;

    @Type(() => Number)
    @IsInt()
    NRUNNO: number;

    @IsOptional()
    @IsString()
    EMPNO?: string;
}
