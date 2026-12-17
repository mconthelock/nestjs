import { PartialType } from '@nestjs/mapped-types';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { FormDto } from 'src/webform/form/dto/form.dto';

export class SearchGpUnaDto extends PartialType(FormDto) {
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    REPORT_YEAR?: number;

    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(12)
    REPORT_MONTH?: number;
}
