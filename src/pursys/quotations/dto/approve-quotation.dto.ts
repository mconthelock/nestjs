import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class ApproveQuotationDto {
    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    APPROVED_BY: string;

    @IsOptional()
    @IsString()
    @MaxLength(255)
    CHANGE_REASON?: string;
}
