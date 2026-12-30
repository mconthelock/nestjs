import { Type } from 'class-transformer';
import { IsArray, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, MaxLength, ValidateNested } from 'class-validator';
import { DataScope } from 'src/common/Entities/docinv/table/APP_PERMISSIONS_GROUP.entity';
import { PermissionEffect } from 'src/common/Entities/docinv/table/APP_PERMISSIONS_USER.entity';

export const DATA_SCOPES: DataScope[] = ['OWN', 'DEPT', 'DIV', 'ALL'];
export const PERM_EFFECTS: PermissionEffect[] = ['ALLOW', 'DENY'];

export class SavePermissionMasterDto {
    @IsInt()
    @Type(() => Number)
    program: number;

    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    permKey: string;

    @IsString()
    @IsNotEmpty()
    @MaxLength(50)
    module: string;

    @IsOptional()
    @IsString()
    @MaxLength(255)
    description?: string;

    @IsOptional()
    @IsInt()
    @Type(() => Number)
    status?: number;

    @IsOptional()
    @IsString()
    @MaxLength(20)
    updatedBy?: string;
}

export class GroupPermissionItemDto {
    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    permKey: string;

    @IsIn(DATA_SCOPES)
    dataScope: DataScope;
}

export class ReplaceGroupPermissionsDto {
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => GroupPermissionItemDto)
    items: GroupPermissionItemDto[];

    @IsOptional()
    @IsString()
    @MaxLength(20)
    updatedBy?: string;
}

export class UpsertUserPermissionDto {
    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    permKey: string;

    @IsIn(PERM_EFFECTS)
    effect: PermissionEffect;

    @IsOptional()
    @IsIn(DATA_SCOPES)
    dataScope?: DataScope | null;

    @IsOptional()
    @IsString()
    @MaxLength(255)
    remark?: string;

    @IsOptional()
    @IsString()
    @MaxLength(20)
    updatedBy?: string;
}
