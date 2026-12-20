import { Type } from 'class-transformer';
import {
    ArrayMinSize,
    IsArray,
    IsBoolean,
    IsInt,
    IsNumber,
    IsOptional,
    Max,
    Min,
    ValidateNested,
} from 'class-validator';

export class ExistingPaymentPlanItemDto {
    @Type(() => Number)
    @IsInt()
    @Min(2000)
    @Max(2150)
    paymentFiscalYear: number;

    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(12)
    paymentFiscalMonth: number;

    @Type(() => Number)
    @IsNumber({ maxDecimalPlaces: 2 })
    @Min(0)
    paymentAmountThb: number;

    @IsBoolean()
    isManualOverride: boolean;
}

export class PaymentPreviewLineDto {
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    categoryId?: number;

    @Type(() => Number)
    @IsInt()
    @Min(2000)
    @Max(2150)
    targetYear: number;

    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(12)
    fiscalMonth: number;

    @Type(() => Number)
    @IsNumber({ maxDecimalPlaces: 2 })
    @Min(0)
    amountThb: number;

    @Type(() => Number)
    @IsInt()
    @Min(-24)
    @Max(60)
    paymentOffsetMonths: number;

    @IsOptional()
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => ExistingPaymentPlanItemDto)
    existingPaymentPlans?: ExistingPaymentPlanItemDto[];
}

export class PaymentPreviewDto {
    @IsArray()
    @ArrayMinSize(1)
    @ValidateNested({ each: true })
    @Type(() => PaymentPreviewLineDto)
    items: PaymentPreviewLineDto[];
}
