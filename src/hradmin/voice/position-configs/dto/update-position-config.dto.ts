import { PartialType } from '@nestjs/mapped-types';
import { CreatePositionConfigDto } from './create-position-config.dto';

export class UpdatePositionConfigDto extends PartialType(
    CreatePositionConfigDto,
) {}
