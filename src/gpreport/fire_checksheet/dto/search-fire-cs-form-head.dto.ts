import { IntersectionType, PartialType } from '@nestjs/mapped-types';
import { CreateFireCsFormHeadDto } from './create-fire-cs-form-head.dto';
import { PaginationDto } from './pagination.dto';

export class SearchFireCsFormHeadDto extends IntersectionType(
    PartialType(CreateFireCsFormHeadDto, { skipNullProperties: false }),
    PaginationDto,
) {}
