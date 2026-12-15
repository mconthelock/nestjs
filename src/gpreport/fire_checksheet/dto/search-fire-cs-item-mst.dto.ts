import { IntersectionType, PartialType } from '@nestjs/mapped-types';
import { CreateFireCsItemMstDto } from './create-fire-cs-item-mst.dto';
import { PaginationDto } from './pagination.dto';

export class SearchFireCsItemMstDto extends IntersectionType(
    PartialType(CreateFireCsItemMstDto, { skipNullProperties: false }),
    PaginationDto,
) {}
