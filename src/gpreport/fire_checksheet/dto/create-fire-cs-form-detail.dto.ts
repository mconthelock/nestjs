import { Transform } from 'class-transformer';
import { IsDateString, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { MaxBytes } from '../fire-checksheet.utils';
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
    @MaxLength(100)
    @MaxBytes(100)
    ROLE_CODE: string;

    @IsOptional()
    @Transform(({ value }) => value === '' ? null : value)
    @IsString()
    @MaxLength(30)
    INSPECTION_FREQUENCY?: string | null;
}
