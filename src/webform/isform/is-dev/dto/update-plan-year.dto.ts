import { PickType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsNotEmpty, Max, Min } from 'class-validator';
import { FormDto } from 'src/webform/form/dto/form.dto';

export class UpdatePlanYearDto extends PickType(FormDto, [
    'NFRMNO',
    'VORGNO',
    'CYEAR',
    'CYEAR2',
    'NRUNNO',
] as const) {
    @IsNotEmpty()
    @Type(() => Number)
    @IsInt()
    @Min(2000)
    @Max(2100)
    PLANYEAR: number;
}
