import { IsBoolean, IsOptional, IsString } from 'class-validator';

export class UpdateBudgetMainTypeDto {
    @IsOptional()
    @IsString()
    NAME_TH?: string;

    @IsOptional()
    @IsString()
    NAME_EN?: string | null;

    @IsOptional()
    @IsBoolean()
    IS_ACTIVE?: boolean;
}
