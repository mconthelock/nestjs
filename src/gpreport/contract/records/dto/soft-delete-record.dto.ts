import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export class SoftDeleteRecordDto {
    @IsOptional()
    @IsIn(['DELETED', 'CANCELLED', 'INACTIVE'])
    RECORD_STATUS?: 'DELETED' | 'CANCELLED' | 'INACTIVE';

    @IsOptional()
    @IsString()
    @MaxLength(1000)
    REMARK?: string;
}
