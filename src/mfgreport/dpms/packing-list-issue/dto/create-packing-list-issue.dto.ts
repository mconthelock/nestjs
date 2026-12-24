import { Type } from 'class-transformer';
import {
    IsBoolean,
    IsNotEmpty,
    IsNumber,
    IsOptional,
    IsString,
    ValidateIf,
    ValidateNested,
} from 'class-validator';
import { ToBoolean } from 'src/common/utils/transform';

class HeaderPLDto {
    @IsNotEmpty()
    @IsString()
    VSHOPORDERNO: string;

    @IsNotEmpty()
    @IsString()
    VSUBJECT: string;

    @IsNotEmpty()
    @IsString()
    VNAMEOFBLDG: string;

    @IsNotEmpty()
    @IsString()
    VSOLDTO: string;
}

class DetailPLDto {
    @IsNotEmpty()
    @IsString()
    VCASE: string;

    @IsNotEmpty()
    @IsString()
    VMFGNO: string;

    @IsNotEmpty()
    @IsString()
    VITEM: string;

    @IsNotEmpty()
    @IsString()
    VPART: string;

    @IsNotEmpty()
    @IsString()
    VDRAWING: string;

    @IsOptional()
    @IsString()
    VDRAWINGL?: string;

    @IsNotEmpty()
    @IsNumber()
    @Type(() => Number)
    NQTY: number;

    // @IsOptional()
    // @IsNumber()
    // @Type(() => Number)
    // NPOSEQ?: number;

    @IsOptional()
    @IsString()
    VORDER_PACK?: string;

    @IsOptional()
    @IsString()
    VDRAWING_PACKING?: string;
}

export class ListPLDto {
    @IsNotEmpty()
    @IsString()
    VCASE: string;

    @IsNotEmpty()
    @IsString()
    VMFGNO: string;

    @IsNotEmpty()
    @IsString()
    VPACKSTYLE: string;

    @IsNotEmpty()
    @IsString()
    @Type(() => String)
    VWIDTH: string;

    @IsNotEmpty()
    @IsString()
    @Type(() => String)
    VLENGTH: string;

    @IsNotEmpty()
    @IsString()
    @Type(() => String)
    VHEIGHT: string;

    @IsNotEmpty()
    @IsNumber()
    @Type(() => Number)
    NNETWEIGHT: number;

    @IsNotEmpty()
    @IsNumber()
    @Type(() => Number)
    NGROSSWEIGHT: number;

    @IsNotEmpty()
    @ValidateNested({ each: true, message: 'Each item in DETAILS must be a valid DetailPLDto' })
    @Type(() => DetailPLDto)
    DETAILS: DetailPLDto[];
}

export class CreatePackingListIssueDto {
    @IsNotEmpty()
    @IsNumber()
    @Type(() => Number)
    ISSUETYPE: number;

    @ValidateIf((o) => !o.SKIP_MARK)
    @IsNotEmpty()
    @IsString()
    SHIPPING_MARK: string;

    @IsNotEmpty()
    @IsString()
    VPROD: string;

    @IsNotEmpty()
    @IsString()
    VP: string;

    @IsNotEmpty()
    @IsString()
    VORDERS: string;

    @IsNotEmpty()
    @IsString()
    VTYPE: string;

    @IsOptional()
    @IsNumber()
    @Type(() => Number)
    NROUND?: number;

    @IsNotEmpty()
    @ValidateNested({ message: 'HEADER must be a valid HeaderPLDto' })
    @Type(() => HeaderPLDto)
    HEADER: HeaderPLDto;

    @IsNotEmpty()
    @ValidateNested({ each: true, message: 'Each item in LIST must be a valid ListPLDto' })
    @Type(() => ListPLDto)
    LIST: ListPLDto[];

    @IsNotEmpty()
    @ValidateNested({ each: true, message: 'Each item in PO LIST must be a valid ListPLDto' })
    @Type(() => ListPLDto)
    POLIST: ListPLDto[];

    @IsNotEmpty()
    @IsBoolean()
    @ToBoolean()
    PO: boolean;

    @IsNotEmpty()
    @IsString()
    HTML: string;

    @IsOptional()
    @IsString()
    POHTML?: string;

    // @IsNotEmpty()
    // @IsBoolean()
    // @ToBoolean()
    // SENDMAIL: boolean;

    @IsNotEmpty()
    @IsString()
    VISSUEBY: string;

    @IsNotEmpty()
    @IsBoolean()
    @ToBoolean()
    CHANGETYPE: boolean;

    @IsNotEmpty()
    @IsBoolean()
    @ToBoolean()
    REVISE: boolean;

    @IsOptional()
    @IsNumber()
    @Type(() => Number)
    REVISEID: number;

    @IsNotEmpty()
    @IsBoolean()
    @ToBoolean()
    CHANGELIST: boolean;

    @IsNotEmpty()
    @IsBoolean()
    @ToBoolean()
    NEWLIST: boolean;

    @IsNotEmpty()
    @IsBoolean()
    @ToBoolean()
    SKIP_MARK?: boolean;
}
