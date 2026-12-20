import {
    IsNotEmpty,
    IsString,
    IsEnum,
    IsBoolean,
    IsOptional,
    IsArray,
    ArrayNotEmpty,
    ValidateIf,
    MaxLength,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { AttributeDataType, OptionSource } from 'src/common/Entities/pursys/table/CATEGORY_ATTRIBUTES.entity';

export class CreateCategoryAttributeDto {
    @IsString()
    @IsNotEmpty({ message: 'Attribute NAME is required' })
    @MaxLength(100)
    NAME: string;

    @IsEnum(AttributeDataType)
    @IsOptional()
    DATA_TYPE?: AttributeDataType = AttributeDataType.TEXT;

    @IsOptional()
    @Transform(({ value }) => {
        if (value === 1 || value === '1' || value === 'true') return true;
        if (value === 0 || value === '0' || value === 'false') return false;
        return value;
    })
    @IsBoolean()
    IS_REQUIRED?: boolean = false;

    @IsEnum(OptionSource)
    @IsOptional()
    OPTION_SOURCE?: OptionSource = OptionSource.NONE;

    @ValidateIf((o) => o.OPTION_SOURCE === OptionSource.FIXED)
    @IsArray({ message: 'FIXED_OPTIONS must be a non-empty string array when OPTION_SOURCE is fixed' })
    @ArrayNotEmpty({ message: 'FIXED_OPTIONS must contain at least one option' })
    @IsString({ each: true })
    FIXED_OPTIONS?: string[] | null;

    @ValidateIf((o) => o.OPTION_SOURCE === OptionSource.FUNCTION)
    @IsString()
    @IsNotEmpty({ message: 'FUNCTION_NAME is required when OPTION_SOURCE is function' })
    @MaxLength(100)
    FUNCTION_NAME?: string | null;
}
