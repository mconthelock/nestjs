import { IntersectionType, PartialType } from '@nestjs/mapped-types';
import { CreateFireCsFormResultDto } from './create-fire-cs-form-result.dto';
import { PaginationDto } from './pagination.dto';

export class SearchFireCsFormResultDto extends IntersectionType(
    PartialType(CreateFireCsFormResultDto, { skipNullProperties: false }),
    PaginationDto,
) {}
