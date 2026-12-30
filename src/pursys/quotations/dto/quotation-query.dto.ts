import { IsDateString, IsEnum, IsOptional, IsString } from 'class-validator';
import { QuotationStatus } from 'src/common/Entities/pursys/table/QUOTATIONS.entity';

export class QuotationQueryDto {
    @IsOptional()
    @IsString()
    VENDOR_CODE?: string;

    @IsOptional()
    @IsEnum(QuotationStatus)
    STATUS?: QuotationStatus;

    @IsOptional()
    @IsDateString()
    VALID_FROM?: string;

    @IsOptional()
    @IsDateString()
    VALID_TO?: string;

    @IsOptional()
    @IsString()
    keyword?: string;

    @IsOptional()
    @IsString()
    DEPT_CODE?: string;
}
