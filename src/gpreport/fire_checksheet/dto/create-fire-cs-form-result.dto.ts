import { Transform } from 'class-transformer';
import { IsNotEmpty, IsNumber, IsOptional, IsString, MaxLength } from 'class-validator';
import { MaxBytes, numberInput } from '../fire-checksheet.utils';
import { FireCsFormResultKeyDto } from './fire-checksheet-key.dto';

export class CreateFireCsFormResultDto extends FireCsFormResultKeyDto {
    @Transform(({ value }) => numberInput(value))
    @IsNumber({ allowNaN: false, allowInfinity: false })
    TYPE_ID: number;

    @IsString()
    @IsNotEmpty()
    @MaxLength(1000)
    @MaxBytes(1000)
    VALUE_TEXT: string;

    @IsOptional()
    @Transform(({ value }) => value === '' ? null : value)
    @IsString()
    @MaxLength(1000)
    @MaxBytes(1000)
    REMARK?: string | null;
}
