import { IntersectionType, PartialType } from '@nestjs/mapped-types';
import { CreateFireCsFormItemDto } from './create-fire-cs-form-item.dto';
import { PaginationDto } from './pagination.dto';

export class SearchFireCsFormItemDto extends IntersectionType(
    PartialType(CreateFireCsFormItemDto, { skipNullProperties: false }),
    PaginationDto,
) {}
