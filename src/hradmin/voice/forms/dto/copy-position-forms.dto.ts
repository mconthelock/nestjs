import { Type } from 'class-transformer';
import { IsInt, IsNotEmpty, IsString, Min } from 'class-validator';

export class CopyPositionFormsDto {
    @IsString()
    @IsNotEmpty()
    sourceEvalType: string;

    @IsInt()
    @Min(1)
    @Type(() => Number)
    sourcePositionId: number;

    @IsString()
    @IsNotEmpty()
    targetEvalType: string;

    @IsInt()
    @Min(1)
    @Type(() => Number)
    targetPositionId: number;
}
