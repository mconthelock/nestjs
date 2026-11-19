import { Transform } from 'class-transformer';
import { IsNotEmpty, IsNumber, IsOptional, IsString, MaxLength } from 'class-validator';
import { MaxBytes, numberInput } from '../fire-checksheet.utils';
import { FireCsItemMstKeyDto } from './fire-checksheet-key.dto';

export class CreateFireCsItemMstDto extends FireCsItemMstKeyDto {
    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    @MaxBytes(100)
    ITEM_CODE: string;

    @IsString()
    @IsNotEmpty()
    @MaxLength(200)
    @MaxBytes(200)
    ITEM_NAME: string;

    @IsOptional()
    @Transform(({ value }) => value === '' ? null : value)
    @IsString()
    @MaxLength(100)
    @MaxBytes(100)
    GROUP_CODE?: string | null;

    @IsString()
    @IsNotEmpty()
    @MaxLength(10)
    @MaxBytes(10)
    VALUE_TYPE: string;

    @Transform(({ value }) => numberInput(value))
    @IsNumber({ allowNaN: false, allowInfinity: false })
    DISPLAY_ORDER: number;

    @IsString()
    @IsNotEmpty()
    @MaxLength(1)
    @MaxBytes(1)
    STATUS: string;
}
