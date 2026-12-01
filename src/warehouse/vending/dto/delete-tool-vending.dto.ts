import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class DeleteToolVendingDto {
    @IsString()
    @IsNotEmpty()
    SPRODID: string;

    @IsString()
    @IsOptional()
    UPDATED_BY?: string;
}
