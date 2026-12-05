import { Type } from 'class-transformer';
import {
    IsArray,
    IsDate,
    IsIn,
    IsInt,
    IsNotEmpty,
    IsNumber,
    IsOptional,
    IsString,
    Max,
    Min,
    ValidateNested,
} from 'class-validator';

export class QuestionScaleDto {
    @IsInt()
    @Min(0)
    @Max(4)
    @Type(() => Number)
    SCORE_VALUE: number;

    @IsOptional()
    @IsString()
    LABEL_TH?: string;

    @IsOptional()
    @IsString()
    LABEL_EN?: string;

    @IsOptional()
    @IsIn([0, 1])
    @Type(() => Number)
    IS_ENABLED?: number;

    @IsOptional()
    @IsIn([0, 1])
    @Type(() => Number)
    REQUIRE_REASON?: number;
}

export class CreateQuestionDto {
    @IsNumber()
    @Type(() => Number)
    CATEGORY_ID: number;

    @IsString()
    @IsNotEmpty()
    QUESTION_TEXT_TH: string;

    @IsOptional()
    @IsString()
    QUESTION_TEXT_EN?: string;

    @IsOptional()
    @IsString()
    DESCRIPTION_TH?: string;

    @IsOptional()
    @IsString()
    DESCRIPTION_EN?: string;

    @IsOptional()
    @IsNumber()
    @Type(() => Number)
    SORT_ORDER?: number;

    @IsOptional()
    @IsIn([0, 1])
    @Type(() => Number)
    IS_ACTIVE?: number;

    @IsOptional()
    @IsString()
    CREATED_BY?: string;

    @IsOptional()
    @IsDate()
    @Type(() => Date)
    CREATED_AT?: Date;

    @IsOptional()
    @IsString()
    UPDATED_BY?: string;

    @IsOptional()
    @IsDate()
    @Type(() => Date)
    UPDATED_AT?: Date;

    @IsOptional()
    @IsArray()
    @IsString({ each: true })
    APPLICABLE_TYPES?: string[];

    @IsOptional()
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => QuestionScaleDto)
    SCALES?: QuestionScaleDto[];
}
