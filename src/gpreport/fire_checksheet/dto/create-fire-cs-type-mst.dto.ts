import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { MaxBytes } from '../fire-checksheet.utils';
import { FireCsTypeMstKeyDto } from './fire-checksheet-key.dto';

export class CreateFireCsTypeMstDto extends FireCsTypeMstKeyDto {
    @IsString()
    @IsNotEmpty()
    @MaxLength(30)
    @MaxBytes(30)
    TYPE_CODE: string;

    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    @MaxBytes(100)
    TYPE_NAME: string;

    @IsString()
    @IsNotEmpty()
    @MaxLength(1)
    @MaxBytes(1)
    STATUS: string;
}
