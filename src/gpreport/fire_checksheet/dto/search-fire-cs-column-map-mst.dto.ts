import { IntersectionType, PartialType } from '@nestjs/mapped-types';
import { CreateFireCsColumnMapMstDto } from './create-fire-cs-column-map-mst.dto';
import { PaginationDto } from './pagination.dto';

export class SearchFireCsColumnMapMstDto extends IntersectionType(
    PartialType(CreateFireCsColumnMapMstDto, { skipNullProperties: false }),
    PaginationDto,
) {}
