import { OmitType, PartialType } from '@nestjs/mapped-types';
import { CreateFireCsFormHeadDto } from './create-fire-cs-form-head.dto';

export class UpdateFireCsFormHeadDto extends PartialType(
    OmitType(CreateFireCsFormHeadDto, ['NFRMNO', 'VORGNO', 'CYEAR', 'CYEAR2', 'NRUNNO'] as const),
    { skipNullProperties: false },
) {}
