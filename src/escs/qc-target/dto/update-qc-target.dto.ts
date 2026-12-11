import { PartialType } from '@nestjs/swagger';
import { CreateQcTargetDto } from './create-qc-target.dto';

export class UpdateQcTargetDto extends PartialType(CreateQcTargetDto) {}
