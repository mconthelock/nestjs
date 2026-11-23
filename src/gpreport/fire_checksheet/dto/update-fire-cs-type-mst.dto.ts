import { OmitType, PartialType } from '@nestjs/mapped-types';
import { CreateFireCsTypeMstDto } from './create-fire-cs-type-mst.dto';

export class UpdateFireCsTypeMstDto extends PartialType(
    OmitType(CreateFireCsTypeMstDto, ['TYPE_ID'] as const),
    { skipNullProperties: false },
) {}
