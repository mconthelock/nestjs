import { Type } from 'class-transformer';
import {
    IsArray,
    IsIn,
    IsNumber,
    IsOptional,
    IsString,
    ValidateNested,
} from 'class-validator';
import { DataScope } from 'src/common/Entities/docinv/table/APP_PERMISSIONS_GROUP.entity';
import { PermissionEffect } from 'src/common/Entities/docinv/table/APP_PERMISSIONS_USER.entity';

export class IsPurPermissionItemDto {
    @IsString()
    PERM_KEY: string;

    @IsIn(['ALLOW', 'DENY'])
    EFFECT: PermissionEffect;

    @IsOptional()
    @IsIn(['OWN', 'DEPT', 'DIV', 'ALL'])
    DATA_SCOPE?: DataScope | null;

    @IsOptional()
    @IsString()
    REMARK?: string | null;
}

export class CreateIsPurDto {
    @Type(() => Number)
    @IsNumber()
    NFRMNO: number;

    @IsString()
    VORGNO: string;

    @IsString()
    CYEAR: string;

    @IsOptional()
    @IsString()
    CYEAR2?: string;

    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    NRUNNO?: number;

    @IsString()
    REQBY: string;

    @IsString()
    INPUTBY: string;

    @IsOptional()
    @IsString()
    TARGET_EMPNO?: string;

    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    PROGRAM?: number;

    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    REQ_TYPE?: number;

    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    STATUS?: number;

    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    CURRENT_GROUP_ID?: number | null;

    @Type(() => Number)
    @IsNumber()
    GROUP_ID: number;

    @IsOptional()
    @IsString()
    REASON?: string;

    @IsOptional()
    @IsString()
    REQ_ORG?: string;

    @IsOptional()
    @IsString()
    REQ_PIC?: string;

    @IsOptional()
    @IsString()
    REMARK?: string;

    @IsOptional()
    @IsString()
    VREMARK?: string;

    @IsOptional()
    @IsString()
    DRAFT?: string;

    @IsOptional()
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => IsPurPermissionItemDto)
    PERMISSIONS?: IsPurPermissionItemDto[];
}

export class SearchIsPurDto {
    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    NFRMNO?: number;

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
    @Type(() => Number)
    @IsNumber()
    NRUNNO?: number;

    @IsOptional()
    @IsString()
    TARGET_EMPNO?: string;

    @IsOptional()
    @IsString()
    EMPNO?: string;
}

export class ApproveProvisionIsPurDto {
    @Type(() => Number)
    @IsNumber()
    NFRMNO: number;

    @IsString()
    VORGNO: string;

    @IsString()
    CYEAR: string;

    @IsString()
    CYEAR2: string;

    @Type(() => Number)
    @IsNumber()
    NRUNNO: number;

    @IsString()
    EMPNO: string;

    @IsOptional()
    @IsString()
    REMARK?: string;

    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    GROUP_ID?: number;

    @IsOptional()
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => IsPurPermissionItemDto)
    PERMISSIONS?: IsPurPermissionItemDto[];
}
