import { OmitType, PartialType } from '@nestjs/mapped-types';
import { CreateFireCsFormItemDto } from './create-fire-cs-form-item.dto';

export class UpdateFireCsFormItemDto extends PartialType(
    OmitType(CreateFireCsFormItemDto, ['NFRMNO', 'VORGNO', 'CYEAR', 'CYEAR2', 'NRUNNO', 'ITEM_ID'] as const),
    { skipNullProperties: false },
) {}
