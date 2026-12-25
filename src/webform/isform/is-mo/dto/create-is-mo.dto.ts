import { IsArray, IsDate, IsNumber, IsOptional, IsString } from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { PickType } from '@nestjs/swagger';
import { CreateFormDto } from 'src/webform/form/dto/create-form.dto';

export class CreateIsMoDto extends PickType(CreateFormDto, [
    'NFRMNO',
    'VORGNO',
    'CYEAR',
    'REQBY',
    'DRAFT',
    'INPUTBY',
    'REMARK',
] as const) {
    @IsNumber()
    @Type(() => Number)
    NFRMNO: number;

    @IsString()
    VORGNO: string;

    @IsString()
    @Type(() => String)
    CYEAR: string;

    @IsOptional()
    @IsString()
    CYEAR2?: string;

    @IsOptional()
    @IsNumber()
    @Type(() => Number)
    NRUNNO?: number;

    @IsNumber()
    @Type(() => Number)
    REQ_TYPE: number;

    @IsOptional()
    @IsNumber()
    @Type(() => Number)
    PRIORITY?: number;

    @IsOptional()
    @IsNumber()
    @Type(() => Number)
    STATUS?: number;

    @IsString()
    TITLE: string;

    @IsOptional()
    @IsString()
    DETAIL?: string;

    @IsString()
    COMPUTER_NAME: string;

    @IsOptional()
    @IsString()
    COMPUTER_UID?: string;

    @IsString()
    LOCATION: string;

    @IsOptional()
    @IsString()
    CONTACT_TEL?: string;

    @IsOptional()
    @IsDate()
    @Transform(({ value }) => (value ? new Date(value) : undefined))
    EXPECTED_DATE?: Date;

    @IsOptional()
    @IsString()
    REQ_ORG?: string;

    @IsOptional()
    @IsString()
    REQ_PIC?: string;

    @IsOptional()
    @IsDate()
    @Transform(({ value }) => (value ? new Date(value) : undefined))
    REQ_DATE?: Date;

    @IsOptional()
    @IsString()
    SW_NAME?: string;

    @IsOptional()
    @IsString()
    SW_VERSION?: string;

    @IsOptional()
    @IsString()
    SW_REASON?: string;

    @IsOptional()
    @IsString()
    VREMARK?: string;

    @IsOptional()
    @IsArray()
    @Transform(({ value }) => {
        if (Array.isArray(value)) return value.map((v) => Number(v)).filter((v) => !Number.isNaN(v));
        if (value !== undefined && value !== null && value !== '') {
            const num = Number(value);
            return Number.isNaN(num) ? [] : [num];
        }
        return undefined;
    })
    DELETE_FILES?: number[];
}
