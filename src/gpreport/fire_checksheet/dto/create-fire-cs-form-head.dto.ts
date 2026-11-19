import { Transform } from 'class-transformer';
import { IsIn, IsNotEmpty, IsNumber, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { MaxBytes, numberInput } from '../fire-checksheet.utils';
import { FireCsFormHeadKeyDto } from './fire-checksheet-key.dto';

export class CreateFireCsFormHeadDto extends FireCsFormHeadKeyDto {
    @Transform(({ value }) => numberInput(value))
    @IsNumber({ allowNaN: false, allowInfinity: false })
    TYPE_ID: number;

    @IsString()
    @IsNotEmpty()
    @MaxLength(2)
    @MaxBytes(2)
    @IsIn(['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'])
    FMONTH: string;

    @IsString()
    @IsNotEmpty()
    @MaxLength(4)
    @MaxBytes(4)
    @Matches(/^[0-9]{4}$/)
    FYEAR: string;

    @IsOptional()
    @Transform(({ value }) => value === '' ? null : value)
    @IsString()
    @MaxLength(100)
    @MaxBytes(100)
    SCOPE_CODE?: string | null;
}
