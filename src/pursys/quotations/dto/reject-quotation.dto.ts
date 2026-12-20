import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class RejectQuotationDto {
    @IsString()
    @IsNotEmpty({ message: 'Rejection REASON is required' })
    @MaxLength(500)
    REASON: string;

    @IsOptional()
    @IsString()
    @MaxLength(100)
    REJECTED_BY?: string;
}
