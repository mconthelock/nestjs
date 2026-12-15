import { IntersectionType, OmitType, PartialType } from '@nestjs/mapped-types';
import { IsDateString, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { FireFceDetailKeyDto } from './fire-fce-key.dto';
import { PaginationDto } from '../../fire_checksheet/dto/pagination.dto';

export class CreateFireFceFdcDetailDto extends FireFceDetailKeyDto {
    @IsOptional()
    @IsString()
    @MaxLength(5)
    CHECKER?: string | null;

    @IsDateString({ strict: true })
    CHECK_DATE: string;

    @IsString()
    @MaxLength(200)
    @IsNotEmpty()
    LOCATION: string;

    @IsOptional()
    @IsString()
    @MaxLength(30)
    CLEAN_STATUS?: string | null;

    @IsOptional()
    @IsString()
    @MaxLength(30)
    CONNECTION_STATUS?: string | null;

    @IsOptional()
    @IsString()
    @MaxLength(30)
    GASKET_STATUS?: string | null;

    @IsOptional()
    @IsString()
    @MaxLength(30)
    CAP_STATUS?: string | null;

    @IsOptional()
    @IsString()
    @MaxLength(500)
    REMARK?: string | null;
}

export class UpdateFireFceFdcDetailDto extends PartialType(
    OmitType(CreateFireFceFdcDetailDto, ['NFRMNO', 'VORGNO', 'CYEAR', 'CYEAR2', 'NRUNNO', 'DID'] as const),
    { skipNullProperties: false },
) {}

export class SearchFireFceFdcDetailDto extends IntersectionType(
    PartialType(CreateFireFceFdcDetailDto, { skipNullProperties: false }),
    PaginationDto,
) {}
