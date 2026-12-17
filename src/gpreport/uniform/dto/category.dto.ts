import { Transform, Type } from 'class-transformer';
import {
    IsArray,
    IsIn,
    IsInt,
    IsNotEmpty,
    IsNumber,
    IsOptional,
    IsString,
    Min,
    ValidateNested,
} from 'class-validator';

const toTrimmedString = ({ value }: { value: unknown }) =>
    value === undefined || value === null ? undefined : String(value).trim();

const toOptionalNumber = ({ value }: { value: unknown }) => {
    if (value === undefined || value === null || value === '') return undefined;
    const num = Number(value);
    return Number.isNaN(num) ? value : num;
};

export class CreateCategoryProductItemDto {
    @Transform(toTrimmedString)
    @IsString()
    @IsNotEmpty({ message: 'กรุณาระบุขนาดสินค้า (PROD_SIZES)' })
    PROD_SIZES: string;

    @IsOptional()
    @Transform(toTrimmedString)
    @IsString()
    PROD_WIDTH?: string;

    @IsOptional()
    @Transform(toTrimmedString)
    @IsString()
    PROD_HEIGHT?: string;

    @IsOptional()
    @Transform(toOptionalNumber)
    @IsNumber({}, { message: 'ราคาสินค้า (PROD_PRICE) ต้องเป็นตัวเลข' })
    @Min(0, { message: 'ราคาสินค้า (PROD_PRICE) ต้องไม่ติดลบ' })
    PROD_PRICE?: number;

    @IsOptional()
    @Transform(toOptionalNumber)
    @IsInt({ message: 'จำนวนคงเหลือ (PROD_REMAIN) ต้องเป็นจำนวนเต็ม' })
    @Min(0, { message: 'จำนวนคงเหลือ (PROD_REMAIN) ต้องไม่ติดลบ' })
    PROD_REMAIN?: number;

    @IsOptional()
    @Transform(toOptionalNumber)
    @IsInt({ message: 'จำนวนขั้นต่ำ (PROD_MIN) ต้องเป็นจำนวนเต็ม' })
    @Min(0, { message: 'จำนวนขั้นต่ำ (PROD_MIN) ต้องไม่ติดลบ' })
    PROD_MIN?: number;

    @IsOptional()
    @Transform(toTrimmedString)
    @IsString()
    PROD_TYPE?: string;
}

export class CreateUniformCategoryDto {
    @Transform(toTrimmedString)
    @IsString()
    @IsNotEmpty({ message: 'กรุณาระบุชื่อหมวดหมู่ (CATNAME)' })
    CATNAME: string;

    @Transform(toTrimmedString)
    @IsString()
    @IsNotEmpty({ message: 'กรุณาระบุคำอธิบายหมวดหมู่ (CATDESC)' })
    CATDESC: string;

    @IsOptional()
    @Transform(toTrimmedString)
    @IsIn(['0', '1'], { message: 'CATANNUAL ต้องเป็น 0 หรือ 1' })
    CATANNUAL?: string;

    @IsOptional()
    @Transform(toTrimmedString)
    @IsString()
    CATIMAGE?: string;

    @IsOptional()
    @Transform(toTrimmedString)
    @IsString()
    CATUNIT?: string;

    @IsOptional()
    @Transform(toTrimmedString)
    @IsString()
    CATMETER?: string;

    @IsOptional()
    @Transform(toOptionalNumber)
    @IsInt({ message: 'CATSEQ ต้องเป็นจำนวนเต็ม' })
    @Min(0, { message: 'CATSEQ ต้องมากกว่าหรือเท่ากับ 0' })
    CATSEQ?: number;

    @IsOptional()
    @Transform(toTrimmedString)
    @IsString()
    CATGROUP?: string;

    @IsOptional()
    @Transform(toTrimmedString)
    @IsString()
    CATREMARK?: string;

    @IsOptional()
    @Transform(toTrimmedString)
    @IsString()
    UPDATE_BY?: string;

    @IsOptional()
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => CreateCategoryProductItemDto)
    PRODUCTS?: CreateCategoryProductItemDto[];
}

export class UpdateUniformCategoryDto {
    @Type(() => Number)
    @IsInt({ message: 'CATID ต้องเป็นจำนวนเต็ม' })
    @Min(1, { message: 'CATID ไม่ถูกต้อง' })
    CATID: number;

    @IsOptional()
    @Transform(toTrimmedString)
    @IsString()
    @IsNotEmpty({ message: 'กรุณาระบุชื่อหมวดหมู่ (CATNAME)' })
    CATNAME?: string;

    @IsOptional()
    @Transform(toTrimmedString)
    @IsString()
    @IsNotEmpty({ message: 'กรุณาระบุคำอธิบายหมวดหมู่ (CATDESC)' })
    CATDESC?: string;

    @IsOptional()
    @Transform(toTrimmedString)
    @IsIn(['0', '1'], { message: 'CATANNUAL ต้องเป็น 0 หรือ 1' })
    CATANNUAL?: string;

    @IsOptional()
    @Transform(toTrimmedString)
    @IsString()
    CATIMAGE?: string;

    @IsOptional()
    @Transform(toTrimmedString)
    @IsString()
    CATUNIT?: string;

    @IsOptional()
    @Transform(toTrimmedString)
    @IsString()
    CATMETER?: string;

    @IsOptional()
    @Transform(toOptionalNumber)
    @IsInt({ message: 'CATSEQ ต้องเป็นจำนวนเต็ม' })
    @Min(0, { message: 'CATSEQ ต้องมากกว่าหรือเท่ากับ 0' })
    CATSEQ?: number;

    @IsOptional()
    @Transform(toTrimmedString)
    @IsString()
    CATGROUP?: string;

    @IsOptional()
    @Transform(toTrimmedString)
    @IsString()
    CATREMARK?: string;
}
