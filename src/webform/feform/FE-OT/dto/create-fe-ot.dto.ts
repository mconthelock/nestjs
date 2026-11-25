import { PickType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
    IsDate,
    IsNotEmpty,
    IsNumber,
    IsOptional,
    IsString,
} from 'class-validator';
import { FormDto } from 'src/webform/form/dto/form.dto';

export class CreatefeotDetails {
    @IsNumber()
    @Type(() => Number)
    PLANYEAR: number;

    @IsNumber()
    @Type(() => Number)
    PLANMONTH: number;

    @IsNotEmpty()
    @IsString()
    @Type(() => String)
    SEMPNO: string;

    @IsNotEmpty()
    @IsDate()
    @Type(() => Date)
    WORKDATE: Date;

    @IsNotEmpty()
    @IsString()
    @Type(() => String)
    WORKTIMEIN: string;

    @IsNotEmpty()
    @IsString()
    @Type(() => String)
    WORKTIMEOUT: string;

    @IsNumber()
    @Type(() => Number)
    WORKHOURS: number;

    @IsNumber()
    @Type(() => Number)
    WORKTYPE: number;

    @IsNotEmpty()
    @IsString()
    @Type(() => String)
    CSTATUS: string;

    @IsNotEmpty()
    @IsString()
    @Type(() => String)
    WORKDESC: string;

    @IsOptional()
    @Type(() => String)
    WORKFILE?: string;
}

export class CreatefeotForm {
    @IsNumber()
    @Type(() => Number)
    PLANYEAR: number;

    @IsNumber()
    @Type(() => Number)
    PLANMONTH: number;

    @IsOptional()
    @Type(() => String)
    PLANREMARK?: string;
}

export class CreateFileOTDto extends PickType(FormDto, [
    'NFRMNO',
    'VORGNO',
    'CYEAR',
    'CYEAR2',
    'NRUNNO',
] as const) {}
