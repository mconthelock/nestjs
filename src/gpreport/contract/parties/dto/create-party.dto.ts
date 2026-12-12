import { IsString, IsDate, IsOptional } from 'class-validator';
import { Type } from 'class-transformer';

export class CreatePartyDto {
    @IsString()
    PARTY_NAME: string;

    @IsString()
    TAX_ID: string;

    @IsString()
    ADDRESS: string;

    @IsString()
    IS_ACTIVE: string;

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
}
