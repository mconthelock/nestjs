import { Transform } from 'class-transformer';
import { IsInt, IsNotEmpty, IsNumber, IsString, Matches, Max, MaxLength, Min } from 'class-validator';
import { fixedChar, MaxBytes, numberInput } from '../fire-checksheet.utils';

export class FireCsFormKeyDto {
    @Transform(({ value }) => numberInput(value))
    @IsInt()
    @Min(-999)
    @Max(999)
    NFRMNO: number;

    @IsString()
    @IsNotEmpty()
    @MaxLength(6)
    @MaxBytes(6)
    VORGNO: string;

    @Transform(({ value }) => fixedChar(value, 2))
    @IsString()
    @IsNotEmpty()
    @MaxLength(2)
    @MaxBytes(2)
    CYEAR: string;

    @Transform(({ value }) => fixedChar(value, 4))
    @IsString()
    @IsNotEmpty()
    @MaxLength(4)
    @MaxBytes(4)
    CYEAR2: string;

    @Transform(({ value }) => numberInput(value))
    @IsInt()
    @Min(-999999)
    @Max(999999)
    NRUNNO: number;
}

export class FireCsTypeMstKeyDto {
    @Transform(({ value }) => numberInput(value))
    @IsNumber({ allowNaN: false, allowInfinity: false })
    TYPE_ID: number;
}

export class FireCsItemMstKeyDto {
    @Transform(({ value }) => numberInput(value))
    @IsNumber({ allowNaN: false, allowInfinity: false })
    ITEM_ID: number;

    @Transform(({ value }) => numberInput(value))
    @IsNumber({ allowNaN: false, allowInfinity: false })
    TYPE_ID: number;
}

export class FireCsColumnMapMstKeyDto {
    @Transform(({ value }) => numberInput(value))
    @IsNumber({ allowNaN: false, allowInfinity: false })
    TYPE_ID: number;

    @IsString()
    @IsNotEmpty()
    @MaxLength(3)
    @MaxBytes(3)
    @Matches(/^([A-Z]{1,2}|[A-W][A-Z]{2}|X[A-E][A-Z]|XF[A-D])$/)
    EXCEL_COLUMN: string;
}

export class FireCsFormHeadKeyDto extends FireCsFormKeyDto {

}

export class FireCsFormDetailKeyDto extends FireCsFormKeyDto {
    @Transform(({ value }) => numberInput(value))
    @IsInt()
    @Min(1)
    @Max(999999)
    DID: number;
}

export class FireCsFormItemKeyDto extends FireCsFormKeyDto {
    @Transform(({ value }) => numberInput(value))
    @IsNumber({ allowNaN: false, allowInfinity: false })
    ITEM_ID: number;
}

export class FireCsFormResultKeyDto extends FireCsFormKeyDto {
    @Transform(({ value }) => numberInput(value))
    @IsInt()
    @Min(-999999)
    @Max(999999)
    DID: number;

    @Transform(({ value }) => numberInput(value))
    @IsNumber({ allowNaN: false, allowInfinity: false })
    ITEM_ID: number;
}

