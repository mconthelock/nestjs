import { IntersectionType, PartialType } from '@nestjs/mapped-types';
import { CreateFireCsFormDetailDto } from './create-fire-cs-form-detail.dto';
import { PaginationDto } from './pagination.dto';

export class SearchFireCsFormDetailDto extends IntersectionType(
    PartialType(CreateFireCsFormDetailDto, { skipNullProperties: false }),
    PaginationDto,
) {}
