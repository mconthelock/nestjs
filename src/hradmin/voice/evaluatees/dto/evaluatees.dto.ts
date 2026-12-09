import { Transform, Type } from 'class-transformer';
import {
    IsArray,
    IsBoolean,
    IsInt,
    IsNumber,
    IsObject,
    IsOptional,
    IsString,
    ValidateNested,
} from 'class-validator';

const emptyStringToNull = ({ value }: { value: unknown }) => {
    if (typeof value === 'string' && value.trim() === '') {
        return null;
    }
    return value;
};

const booleanOrNumberToFlag = ({ value }: { value: unknown }) => {
    if (typeof value === 'boolean') {
        return value ? 1 : 0;
    }
    return value;
};

const toBoolean = ({ value }: { value: unknown }) => {
    if (typeof value === 'boolean') {
        return value;
    }
    if (value === 1 || value === '1' || value === 'true') {
        return true;
    }
    if (value === 0 || value === '0' || value === 'false') {
        return false;
    }
    return value;
};

export class PeerInputDto {
    @IsString()
    PEER_EMPNO: string;

    @IsOptional()
    @IsString()
    EVALUATION_CHANNEL?: string;
}

export class AddEvaluateeItemDto {
    @IsString()
    EMPNO: string;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    POSITION_CONFIG_ID?: number | null;

    @IsOptional()
    @Transform(emptyStringToNull)
    @IsString()
    SNAPSHOT_EMP_NAME?: string | null;

    @IsOptional()
    @Transform(emptyStringToNull)
    @IsString()
    SNAPSHOT_POS_CODE?: string | null;

    @IsOptional()
    @Transform(emptyStringToNull)
    @IsString()
    SNAPSHOT_POS_NAME?: string | null;

    @IsOptional()
    @Transform(emptyStringToNull)
    @IsString()
    SNAPSHOT_DIV_CODE?: string | null;

    @IsOptional()
    @Transform(emptyStringToNull)
    @IsString()
    SNAPSHOT_DIV_NAME?: string | null;

    @IsOptional()
    @Transform(emptyStringToNull)
    @IsString()
    SNAPSHOT_DEPT_CODE?: string | null;

    @IsOptional()
    @Transform(emptyStringToNull)
    @IsString()
    SNAPSHOT_DEPT_NAME?: string | null;

    @IsOptional()
    @Transform(emptyStringToNull)
    @IsString()
    SNAPSHOT_SEC_CODE?: string | null;

    @IsOptional()
    @Transform(emptyStringToNull)
    @IsString()
    SNAPSHOT_SEC_NAME?: string | null;

    @IsOptional()
    @Transform(booleanOrNumberToFlag)
    @Type(() => Number)
    @IsInt()
    IS_INCLUDED?: number;

    @IsOptional()
    @IsString()
    SELF_CHANNEL?: string;

    @IsOptional()
    @Transform(booleanOrNumberToFlag)
    @Type(() => Number)
    @IsInt()
    SELF_ENABLED?: number;

    @IsOptional()
    @Transform(emptyStringToNull)
    @IsString()
    MANAGER_EMPNO?: string | null;

    @IsOptional()
    @IsString()
    MANAGER_CHANNEL?: string;

    @IsOptional()
    @Transform(booleanOrNumberToFlag)
    @Type(() => Number)
    @IsInt()
    SUBORDINATE_ENABLED?: number;

    @IsOptional()
    @IsString()
    SUBORDINATE_CHANNEL?: string;

    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    SUBORDINATE_PERCENT?: number;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    SUBORDINATE_MIN_COUNT?: number;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    SUBORDINATE_TOTAL_KNOWN?: number | null;

    @IsOptional()
    @IsArray()
    @IsString({ each: true })
    PEER_EMPNOS?: string[];

    @IsOptional()
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => PeerInputDto)
    PEERS?: PeerInputDto[];

    @IsOptional()
    @IsArray()
    @IsString({ each: true })
    SAMPLED_SUBORDINATE_EMPNOS?: string[];
}

export class AddEvaluateesDto {
    @IsOptional()
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => AddEvaluateeItemDto)
    ITEMS: AddEvaluateeItemDto[];

    @IsOptional()
    @IsString()
    CREATED_BY?: string;

    @IsOptional()
    @IsString()
    UPDATED_BY?: string;
}

export class UpsertEvaluateeDto {
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    POSITION_CONFIG_ID?: number | null;

    @IsOptional()
    @Transform(emptyStringToNull)
    @IsString()
    SNAPSHOT_EMP_NAME?: string | null;

    @IsOptional()
    @Transform(emptyStringToNull)
    @IsString()
    SNAPSHOT_POS_CODE?: string | null;

    @IsOptional()
    @Transform(emptyStringToNull)
    @IsString()
    SNAPSHOT_POS_NAME?: string | null;

    @IsOptional()
    @Transform(emptyStringToNull)
    @IsString()
    SNAPSHOT_DIV_CODE?: string | null;

    @IsOptional()
    @Transform(emptyStringToNull)
    @IsString()
    SNAPSHOT_DIV_NAME?: string | null;

    @IsOptional()
    @Transform(emptyStringToNull)
    @IsString()
    SNAPSHOT_DEPT_CODE?: string | null;

    @IsOptional()
    @Transform(emptyStringToNull)
    @IsString()
    SNAPSHOT_DEPT_NAME?: string | null;

    @IsOptional()
    @Transform(emptyStringToNull)
    @IsString()
    SNAPSHOT_SEC_CODE?: string | null;

    @IsOptional()
    @Transform(emptyStringToNull)
    @IsString()
    SNAPSHOT_SEC_NAME?: string | null;

    @IsOptional()
    @Transform(booleanOrNumberToFlag)
    @Type(() => Number)
    @IsInt()
    IS_INCLUDED?: number;

    @IsOptional()
    @IsString()
    SELF_CHANNEL?: string;

    @IsOptional()
    @Transform(booleanOrNumberToFlag)
    @Type(() => Number)
    @IsInt()
    SELF_ENABLED?: number;

    @IsOptional()
    @Transform(emptyStringToNull)
    @IsString()
    MANAGER_EMPNO?: string | null;

    @IsOptional()
    @IsString()
    MANAGER_CHANNEL?: string;

    @IsOptional()
    @Transform(booleanOrNumberToFlag)
    @Type(() => Number)
    @IsInt()
    SUBORDINATE_ENABLED?: number;

    @IsOptional()
    @IsString()
    SUBORDINATE_CHANNEL?: string;

    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    SUBORDINATE_PERCENT?: number;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    SUBORDINATE_MIN_COUNT?: number;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    SUBORDINATE_TOTAL_KNOWN?: number | null;

    @IsOptional()
    @IsArray()
    @IsString({ each: true })
    PEER_EMPNOS?: string[];

    @IsOptional()
    @IsObject()
    PEER_CHANNELS?: Record<string, string>;

    @IsOptional()
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => PeerInputDto)
    PEERS?: PeerInputDto[];

    @IsOptional()
    @IsArray()
    @IsString({ each: true })
    SAMPLED_SUBORDINATE_EMPNOS?: string[];

    @IsOptional()
    @IsString()
    CREATED_BY?: string;

    @IsOptional()
    @IsString()
    UPDATED_BY?: string;
}

export class ChannelPatchDto {
    @IsOptional()
    @IsString()
    SELF?: string;

    @IsOptional()
    @IsString()
    MANAGER?: string;

    @IsOptional()
    @IsString()
    PEER_ALL?: string;

    @IsOptional()
    @IsString()
    SUBORDINATE?: string;
}

export class BulkUpdateEvaluateesDto {
    @IsOptional()
    @IsArray()
    @IsString({ each: true })
    EMPNOS: string[];

    @IsOptional()
    @Transform(booleanOrNumberToFlag)
    @Type(() => Number)
    @IsInt()
    IS_INCLUDED?: number;

    @IsOptional()
    @Transform(booleanOrNumberToFlag)
    @Type(() => Number)
    @IsInt()
    SELF_ENABLED?: number;

    @IsOptional()
    @Transform(booleanOrNumberToFlag)
    @Type(() => Number)
    @IsInt()
    SUBORDINATE_ENABLED?: number;

    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    SUBORDINATE_PERCENT?: number;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    SUBORDINATE_MIN_COUNT?: number;

    @IsOptional()
    @ValidateNested()
    @Type(() => ChannelPatchDto)
    CHANNEL_PATCH?: ChannelPatchDto;

    @IsOptional()
    @IsString()
    UPDATED_BY?: string;
}

export class DeleteEvaluateesDto {
    @IsOptional()
    @IsArray()
    @IsString({ each: true })
    EMPNOS: string[];

    @IsOptional()
    @IsString()
    UPDATED_BY?: string;
}

export class ImportEvaluateesDto {
    @IsOptional()
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => AddEvaluateeItemDto)
    ITEMS: AddEvaluateeItemDto[];

    @IsOptional()
    @Transform(toBoolean)
    @IsBoolean()
    HAS_PEER_COLUMN?: boolean;

    @IsOptional()
    @IsString()
    CREATED_BY?: string;

    @IsOptional()
    @IsString()
    UPDATED_BY?: string;
}
