import { Transform } from 'class-transformer';
import { numberInput } from '../../fire_checksheet/fire-checksheet.utils';
import { IntersectionType, OmitType, PartialType } from '@nestjs/mapped-types';
import { IsIn, Matches } from 'class-validator';
import { FireFceHeadKeyDto } from './fire-fce-key.dto';
import { PaginationDto } from '../../fire_checksheet/dto/pagination.dto';

export class CreateFireFceFormHeadDto extends FireFceHeadKeyDto {
    @Transform(({ value }) => numberInput(value))
    @IsIn([2, 3])
    TYPE_ID: number;

    @Matches(/^(0[1-9]|1[0-2])$/)
    FMONTH: string;
}

export class UpdateFireFceFormHeadDto extends PartialType(
    OmitType(CreateFireFceFormHeadDto, ['NFRMNO', 'VORGNO', 'CYEAR', 'CYEAR2', 'NRUNNO'] as const),
    { skipNullProperties: false },
) {}

export class SearchFireFceFormHeadDto extends IntersectionType(
    PartialType(CreateFireFceFormHeadDto, { skipNullProperties: false }),
    PaginationDto,
) {}
