import { Type } from 'class-transformer';
import { IsNotEmpty, IsNumber, IsOptional, IsString } from 'class-validator';

export class FindOneSectionDto {
    @IsNotEmpty()
    @IsString()
    @Type(() => String)
    OWNERCODE: string;

    @IsNotEmpty()
    @IsNumber()
    @Type(() => Number)
    AMEC_SDS_ID: number;
}

export class FindSectionDto {
    @IsOptional()
    @IsString()
    @Type(() => String)
    OWNERCODE?: string;

    @IsOptional()
    @IsNumber()
    @Type(() => Number)
    AMEC_SDS_ID?: number;
}
