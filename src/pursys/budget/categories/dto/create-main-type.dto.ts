import { IsBoolean, IsNotEmpty, IsOptional, IsString, Length } from 'class-validator';

export class CreateBudgetMainTypeDto {
    @IsString()
    @IsNotEmpty()
    @Length(2, 2)
    CODE: string;

    @IsString()
    @IsNotEmpty()
    NAME_TH: string;

    @IsOptional()
    @IsString()
    NAME_EN?: string | null;

    @IsOptional()
    @IsBoolean()
    IS_ACTIVE?: boolean;

    @IsOptional()
    @IsString()
    CREATED_BY?: string | null;
}
