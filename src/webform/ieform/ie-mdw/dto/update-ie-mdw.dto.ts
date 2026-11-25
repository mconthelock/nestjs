import { PartialType } from '@nestjs/swagger';
import { CreateIeMdwDto } from './create-ie-mdw.dto';

export class UpdateIeMdwDto extends PartialType(CreateIeMdwDto) {}
