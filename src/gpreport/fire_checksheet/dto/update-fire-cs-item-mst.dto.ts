import { OmitType, PartialType } from '@nestjs/mapped-types';
import { CreateFireCsItemMstDto } from './create-fire-cs-item-mst.dto';

export class UpdateFireCsItemMstDto extends PartialType(
    OmitType(CreateFireCsItemMstDto, ['ITEM_ID', 'TYPE_ID'] as const),
    { skipNullProperties: false },
) {}
