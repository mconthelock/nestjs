import { IntersectionType, OmitType, PartialType } from '@nestjs/mapped-types';
import { IsDateString, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { FireFceDetailKeyDto } from './fire-fce-key.dto';
import { PaginationDto } from '../../fire_checksheet/dto/pagination.dto';

export class CreateFireFceCabinetDetailDto extends FireFceDetailKeyDto {
    @IsOptional()
    @IsString()
    @MaxLength(100)
    CHECKER_NAME?: string | null;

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
    CABINET_STATUS?: string | null;

    @IsOptional()
    @IsIn([0, 1])
    HOSE_25?: number | null;

    @IsOptional()
    @IsIn([0, 1])
    HOSE_15?: number | null;

    @IsOptional()
    @IsIn([0, 1])
    NOZZLE?: number | null;

    @IsOptional()
    @IsIn([0, 1])
    F_WRENCH?: number | null;

    @IsOptional()
    @IsIn([0, 1])
    Y_SPLITTER?: number | null;

    @IsOptional()
    @IsIn([0, 1])
    TOOL_SET?: number | null;

    @IsOptional()
    @IsIn([0, 1])
    STRETCHER?: number | null;

    @IsOptional()
    @IsIn([0, 1])
    FLASHLIGHT?: number | null;

    @IsOptional()
    @IsInt()
    @Min(0)
    @Max(999999)
    BRIGHT_SUIT_QTY?: number | null;

    @IsOptional()
    @IsInt()
    @Min(0)
    @Max(999999)
    NAVY_SUIT_QTY?: number | null;

    @IsOptional()
    @IsInt()
    @Min(0)
    @Max(999999)
    HELMET_QTY?: number | null;

    @IsOptional()
    @IsInt()
    @Min(0)
    @Max(999999)
    BOOTS_QTY?: number | null;

    @IsOptional()
    @IsInt()
    @Min(0)
    @Max(999999)
    GLOVES_QTY?: number | null;

    @IsOptional()
    @IsString()
    @MaxLength(500)
    REMARK?: string | null;
}

export class UpdateFireFceCabinetDetailDto extends PartialType(
    OmitType(CreateFireFceCabinetDetailDto, ['NFRMNO', 'VORGNO', 'CYEAR', 'CYEAR2', 'NRUNNO', 'DID'] as const),
    { skipNullProperties: false },
) {}

export class SearchFireFceCabinetDetailDto extends IntersectionType(
    PartialType(CreateFireFceCabinetDetailDto, { skipNullProperties: false }),
    PaginationDto,
) {}
