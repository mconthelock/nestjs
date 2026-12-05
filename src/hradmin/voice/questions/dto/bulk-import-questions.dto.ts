import { Type } from 'class-transformer';
import {
    ArrayMinSize,
    IsArray,
    IsOptional,
    ValidateNested,
} from 'class-validator';

export class BulkImportQuestionScaleDto {
    @IsOptional()
    @Type(() => Number)
    SCORE_VALUE?: number;

    @IsOptional()
    LABEL_TH?: string;

    @IsOptional()
    LABEL_EN?: string;

    @IsOptional()
    @Type(() => Number)
    IS_ENABLED?: number;

    @IsOptional()
    @Type(() => Number)
    REQUIRE_REASON?: number;
}

export class BulkImportQuestionItemDto {
    @IsOptional()
    @Type(() => Number)
    CATEGORY_ID?: number;

    @IsOptional()
    QUESTION_TEXT_TH?: string;

    @IsOptional()
    QUESTION_TEXT_EN?: string;

    @IsOptional()
    DESCRIPTION_TH?: string;

    @IsOptional()
    DESCRIPTION_EN?: string;

    @IsOptional()
    @Type(() => Number)
    SORT_ORDER?: number;

    @IsOptional()
    @Type(() => Number)
    IS_ACTIVE?: number;

    @IsOptional()
    CREATED_BY?: string;

    @IsOptional()
    UPDATED_BY?: string;

    @IsOptional()
    @IsArray()
    APPLICABLE_TYPES?: string[];

    @IsOptional()
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => BulkImportQuestionScaleDto)
    SCALES?: BulkImportQuestionScaleDto[];
}

export class BulkImportQuestionsDto {
    @IsArray()
    @ArrayMinSize(1)
    @ValidateNested({ each: true })
    @Type(() => BulkImportQuestionItemDto)
    items: BulkImportQuestionItemDto[];
}
