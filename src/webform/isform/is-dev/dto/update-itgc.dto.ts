import { PickType } from '@nestjs/swagger';
import { IsIn, IsNotEmpty, IsString } from 'class-validator';
import { FormDto } from 'src/webform/form/dto/form.dto';

export class UpdateItgcDto extends PickType(FormDto, [
    'NFRMNO',
    'VORGNO',
    'CYEAR',
    'CYEAR2',
    'NRUNNO',
] as const) {
    @IsNotEmpty()
    @IsString()
    @IsIn(['0', '1'])
    IS_ITGC: string;
}
