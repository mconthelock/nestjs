import { Transform } from 'class-transformer';
import { IsInt, Max, Min } from 'class-validator';
import { FireCsFormKeyDto } from '../../fire_checksheet/dto/fire-checksheet-key.dto';
import { numberInput } from '../../fire_checksheet/fire-checksheet.utils';

export class FireFceHeadKeyDto extends FireCsFormKeyDto {}

export class FireFceDetailKeyDto extends FireFceHeadKeyDto {
    @Transform(({ value }) => numberInput(value))
    @IsInt()
    @Min(1)
    @Max(999999)
    DID: number;
}
