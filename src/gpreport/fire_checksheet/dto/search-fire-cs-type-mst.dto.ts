import { IntersectionType, PartialType } from '@nestjs/mapped-types';
import { CreateFireCsTypeMstDto } from './create-fire-cs-type-mst.dto';
import { PaginationDto } from './pagination.dto';

export class SearchFireCsTypeMstDto extends IntersectionType(
    PartialType(CreateFireCsTypeMstDto, { skipNullProperties: false }),
    PaginationDto,
) {}
