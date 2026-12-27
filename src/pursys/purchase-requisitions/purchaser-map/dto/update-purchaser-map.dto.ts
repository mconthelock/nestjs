import { PartialType } from '@nestjs/mapped-types';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { CreatePurchaserMapDto } from './create-purchaser-map.dto';

export class UpdatePurchaserMapDto extends PartialType(CreatePurchaserMapDto) {
    @IsOptional()
    @IsString()
    @MaxLength(20)
    UPDATED_BY?: string | null;
}
