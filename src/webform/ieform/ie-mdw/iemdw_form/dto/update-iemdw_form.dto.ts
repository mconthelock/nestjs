import { PartialType } from '@nestjs/swagger';
import { CreateIemdwFormDto } from './create-iemdw_form.dto';

export class UpdateIemdwFormDto extends PartialType(CreateIemdwFormDto) {}
