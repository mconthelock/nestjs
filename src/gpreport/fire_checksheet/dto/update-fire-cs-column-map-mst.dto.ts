import { OmitType, PartialType } from '@nestjs/mapped-types';
import { CreateFireCsColumnMapMstDto } from './create-fire-cs-column-map-mst.dto';

export class UpdateFireCsColumnMapMstDto extends PartialType(
    OmitType(CreateFireCsColumnMapMstDto, ['TYPE_ID', 'EXCEL_COLUMN'] as const),
    { skipNullProperties: false },
) {}
