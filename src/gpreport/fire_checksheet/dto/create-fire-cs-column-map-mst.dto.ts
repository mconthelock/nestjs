import { Transform } from 'class-transformer';
import { IsIn, IsNotEmpty, IsNumber, IsOptional, IsString, MaxLength, ValidateIf } from 'class-validator';
import { MaxBytes, numberInput } from '../fire-checksheet.utils';
import { FireCsColumnMapMstKeyDto } from './fire-checksheet-key.dto';

export class CreateFireCsColumnMapMstDto extends FireCsColumnMapMstKeyDto {
    @IsString()
    @IsNotEmpty()
    @MaxLength(500)
    @MaxBytes(500)
    EXPECTED_HEADER: string;

    @IsOptional()
    @Transform(({ value }) => numberInput(value))
    @IsNumber({ allowNaN: false, allowInfinity: false })
    ITEM_ID?: number | null;

    @IsOptional()
    @Transform(({ value }) => value === '' ? null : value)
    @IsString()
    @MaxLength(30)
    @MaxBytes(30)
    TARGET_FIELD?: string | null;

    @ValidateIf((_, value) => value !== undefined)
    @IsString()
    @IsNotEmpty()
    @MaxLength(1)
    @MaxBytes(1)
    @IsIn(['0', '1'])
    REQUIRED_FLAG?: string;

    @ValidateIf((_, value) => value !== undefined)
    @IsString()
    @IsNotEmpty()
    @MaxLength(1)
    @MaxBytes(1)
    @IsIn(['0', '1'])
    STATUS?: string;
}
