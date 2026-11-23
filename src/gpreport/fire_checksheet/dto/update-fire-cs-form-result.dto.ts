import { OmitType, PartialType } from '@nestjs/mapped-types';
import { CreateFireCsFormResultDto } from './create-fire-cs-form-result.dto';

export class UpdateFireCsFormResultDto extends PartialType(
    OmitType(CreateFireCsFormResultDto, ['NFRMNO', 'VORGNO', 'CYEAR', 'CYEAR2', 'NRUNNO', 'DID', 'ITEM_ID'] as const),
    { skipNullProperties: false },
) {}
