import { Transform } from 'class-transformer';
import { IsInt, Max, Min, ValidateIf } from 'class-validator';
import { numberInput } from '../fire-checksheet.utils';

export class PaginationDto {
    @ValidateIf((_, value) => value !== undefined)
    @Transform(({ value }) => numberInput(value))
    @IsInt()
    @Min(1)
    page: number = 1;

    @ValidateIf((_, value) => value !== undefined)
    @Transform(({ value }) => numberInput(value))
    @IsInt()
    @Min(1)
    @Max(100)
    limit: number = 20;
}
