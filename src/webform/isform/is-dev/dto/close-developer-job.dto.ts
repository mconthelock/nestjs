import { PickType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
    IsDate,
    IsNotEmpty,
    IsNumber,
    IsOptional,
    IsString,
    Min,
} from 'class-validator';
import { FormDto } from 'src/webform/form/dto/form.dto';

export class CloseDeveloperJobDto extends PickType(FormDto, [
    'NFRMNO',
    'VORGNO',
    'CYEAR',
    'CYEAR2',
    'NRUNNO',
] as const) {
    @IsNotEmpty()
    @Type(() => Number)
    @IsNumber()
    DEV_SEQ: number;

    @IsNotEmpty()
    @IsString()
    DEV_PIC: string;

    @IsNotEmpty()
    @Type(() => Date)
    @IsDate()
    DEV_ACTUALSTART: Date;

    @IsNotEmpty()
    @Type(() => Date)
    @IsDate()
    DEV_ACTUALEND: Date;

    @IsNotEmpty()
    @Type(() => Number)
    @IsNumber()
    @Min(0.1)
    DEV_ACTUALTIME: number;

    @IsOptional()
    @IsString()
    CONFIRM_SHEET_NO?: string;
}
