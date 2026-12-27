import { IsOptional, IsString, MaxLength } from 'class-validator';

export class QueryPurchaserMapDto {
    @IsOptional()
    @IsString()
    @MaxLength(30)
    costCenterId?: string;

    @IsOptional()
    @IsString()
    @MaxLength(20)
    purchaserEmpno?: string;

    @IsOptional()
    @IsString()
    includeInactive?: string;
}
