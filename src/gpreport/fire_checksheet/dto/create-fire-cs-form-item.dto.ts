import { Transform } from 'class-transformer';
import { IsNotEmpty, IsNumber, IsOptional, IsString, MaxLength } from 'class-validator';
import { MaxBytes, numberInput } from '../fire-checksheet.utils';
import { FireCsFormItemKeyDto } from './fire-checksheet-key.dto';

export class CreateFireCsFormItemDto extends FireCsFormItemKeyDto {
    @IsString()
    @IsNotEmpty()
    @MaxLength(200)
    ITEM_NAME: string;

    @IsOptional()
    @Transform(({ value }) => value === '' ? null : value)
    @IsString()
    @MaxLength(100)
    @MaxBytes(100)
    GROUP_CODE?: string | null;

    @Transform(({ value }) => numberInput(value))
    @IsNumber({ allowNaN: false, allowInfinity: false })
    DISPLAY_ORDER: number;
}
