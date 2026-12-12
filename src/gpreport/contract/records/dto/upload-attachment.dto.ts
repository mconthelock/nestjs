import { IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export const DOC_CATEGORY_VALUES = [
    'CHECKLIST',
    'REVIEW_FORM',
    'CONTRACT',
    'SUPPORTING',
] as const;

export class UploadAttachmentDto {
    @IsNotEmpty()
    @IsIn(DOC_CATEGORY_VALUES)
    DOC_CATEGORY: (typeof DOC_CATEGORY_VALUES)[number];

    @IsOptional()
    @IsString()
    @MaxLength(1000)
    REMARK?: string;
}
