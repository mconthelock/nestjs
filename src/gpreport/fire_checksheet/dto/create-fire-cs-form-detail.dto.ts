import { Transform } from 'class-transformer';
import { IsDateString, IsInt, IsNotEmpty, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { MaxBytes, numberInput } from '../fire-checksheet.utils';
import { FireCsFormDetailKeyDto } from './fire-checksheet-key.dto';

export class CreateFireCsFormDetailDto extends FireCsFormDetailKeyDto {
    @IsOptional()
    @Transform(({ value }) => value === '' ? null : value)
    @IsString()
    @MaxLength(30)
    @MaxBytes(30)
    INSPECTOR_CODE?: string | null;

    @IsOptional()
    @Transform(({ value }) => value === '' ? null : value)
    @IsString()
    @MaxLength(100)
    @MaxBytes(100)
    INSPECTOR_NAME?: string | null;

    @IsDateString({ strict: true })
    INSPECTED_AT: string;

    @IsString()
    @IsNotEmpty()
    @MaxLength(30)
    @MaxBytes(30)
    ROLE_CODE: string;

    @Transform(({ value }) => numberInput(value))
    @IsInt()
    @Min(1)
    @Max(999999)
    ROUND_NO: number;
}
