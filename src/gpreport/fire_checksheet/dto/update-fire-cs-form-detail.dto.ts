import { OmitType, PartialType } from '@nestjs/mapped-types';
import { CreateFireCsFormDetailDto } from './create-fire-cs-form-detail.dto';

export class UpdateFireCsFormDetailDto extends PartialType(
    OmitType(CreateFireCsFormDetailDto, ['NFRMNO', 'VORGNO', 'CYEAR', 'CYEAR2', 'NRUNNO', 'DID'] as const),
    { skipNullProperties: false },
) {}
