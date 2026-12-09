import { Transform, Type } from 'class-transformer';
import {
    IsIn,
    IsInt,
    IsNumber,
    IsObject,
    IsOptional,
    IsString,
    Max,
    MaxLength,
    Min,
    ValidateNested,
} from 'class-validator';

const emptyStringToUndefined = ({ value }: { value: unknown }) => {
    if (typeof value === 'string' && value.trim() === '') {
        return undefined;
    }
    return value;
};

export class GetPeriodQueryDto {
    @Type(() => Number)
    @IsInt({ message: 'period_id must be a valid integer' })
    @Min(1, { message: 'period_id must be a positive integer' })
    period_id: number;
}

export class GetMyAssignmentsQueryDto extends GetPeriodQueryDto {
    @IsOptional()
    @IsString()
    @MaxLength(20)
    evaluator_empno?: string;
}

export class GetOverviewResultsQueryDto extends GetPeriodQueryDto {
    @IsOptional()
    @Transform(emptyStringToUndefined)
    @IsString()
    @MaxLength(50)
    dept_code?: string;

    @IsOptional()
    @Transform(emptyStringToUndefined)
    @IsString()
    @MaxLength(20)
    pos_code?: string;

    @IsOptional()
    @Transform(emptyStringToUndefined)
    @Type(() => Number)
    @IsInt({ message: 'group must be a valid integer between 1 and 9' })
    @Min(1, { message: 'group must be between 1 and 9' })
    @Max(9, { message: 'group must be between 1 and 9' })
    group?: number;
}

export class EnteredByAdminDto {
    @IsOptional()
    @IsString()
    @MaxLength(20)
    empno?: string;

    @IsOptional()
    @IsString()
    @MaxLength(200)
    name?: string;
}

export class AdminEvaluationAnswerItemDto {
    @IsOptional()
    @IsNumber()
    score?: number | null;

    @IsOptional()
    @IsString()
    reason?: string | null;
}

export class SaveEvaluationResponseDto {
    @IsIn(['DRAFT', 'SUBMITTED', 'DECLINED'], {
        message: 'status must be DRAFT, SUBMITTED, or DECLINED',
    })
    status: 'DRAFT' | 'SUBMITTED' | 'DECLINED';

    @IsOptional()
    @IsObject({ message: 'answers must be an object keyed by questionId' })
    answers?: Record<string, AdminEvaluationAnswerItemDto>;

    @IsOptional()
    @IsString()
    overall_strength?: string | null;

    @IsOptional()
    @IsString()
    overall_improvement?: string | null;

    @IsOptional()
    @IsString()
    decline_reason?: string | null;
}

export class SaveAdminEvaluationResponseDto extends SaveEvaluationResponseDto {
    @IsIn(['DRAFT', 'SUBMITTED'], {
        message: 'status must be either DRAFT or SUBMITTED',
    })
    declare status: 'DRAFT' | 'SUBMITTED';

    @IsOptional()
    @ValidateNested()
    @Type(() => EnteredByAdminDto)
    entered_by_admin?: EnteredByAdminDto | null;

    @IsOptional()
    @IsString()
    @MaxLength(1000)
    admin_note?: string | null;
}

export interface EvaluationPersonDto {
    empno: string;
    name: string;
    position?: string;
    department: string;
}

export interface AdminEvaluationListItemDto {
    id: number;
    evaluator_type: string;
    evaluation_type: string;
    status: string;
    question_count: number;
    answered_count: number;
    allow_admin_editing: boolean;
    submitted_via: string | null;
    submitted_at: string | null;
    decline_reason: string;
    declined_at: string | null;
    updated_at: string | null;
    evaluator: EvaluationPersonDto;
    target: EvaluationPersonDto;
}

export interface QuestionScaleDto {
    score: number;
    label: string;
    label_en?: string;
    is_enabled: boolean;
    require_reason: boolean;
}

export interface CategoryBreadcrumbItemDto {
    id: number;
    code: string;
    name: string;
    name_en?: string;
    description?: string;
    description_en?: string;
}

export interface AdminEvaluationQuestionDto {
    id: number;
    question_text: string;
    question_text_en?: string;
    description: string;
    description_en?: string;
    is_required: boolean;
    category_breadcrumb: CategoryBreadcrumbItemDto[];
    scales: QuestionScaleDto[];
}

export interface AdminEvaluationDetailDto {
    id: number;
    allow_admin_editing: boolean;
    evaluator_type: string;
    evaluation_type: string;
    status: string;
    submitted_via: string | null;
    decline_reason: string;
    declined_at: string | null;
    updated_at: string | null;
    admin_note: string;
    overall_strength: string;
    overall_improvement: string;
    period: {
        name: string;
    };
    evaluator: EvaluationPersonDto;
    target: EvaluationPersonDto;
    entered_by_admin: {
        empno: string;
        name: string;
    } | null;
    questions: AdminEvaluationQuestionDto[];
    answers: Record<string, { score: number | null; reason: string }>;
}

export interface SaveAdminEvaluationResultDto {
    id: number;
    status: string;
    submitted_via: string;
    answered_count: number;
    question_count: number;
    updated_at: string;
}

export interface MyAssignmentListItemDto {
    id: number;
    period_id: number;
    evaluator_type: string;
    evaluation_type: string;
    status: string;
    question_count: number;
    answered_count: number;
    submitted_at: string | null;
    decline_reason: string;
    declined_at: string | null;
    updated_at: string | null;
    target: EvaluationPersonDto;
}

export interface MyAssignmentPeriodDto {
    id: number;
    name: string;
    start_date: string | null;
    end_date: string | null;
    status: string;
    allow_draft: boolean;
    allow_edit_before_close: boolean;
}

export interface MyAssignmentDetailDto {
    id: number;
    period_id: number;
    evaluator_type: string;
    evaluation_type: string;
    status: string;
    submitted_at: string | null;
    decline_reason: string;
    declined_at: string | null;
    updated_at: string | null;
    period: MyAssignmentPeriodDto;
    target: EvaluationPersonDto;
    questions: AdminEvaluationQuestionDto[];
    answers: Record<string, { score: number | null; reason: string }>;
    overall_strength: string;
    overall_improvement: string;
}

export interface SaveMyAssignmentResultDto extends SaveAdminEvaluationResultDto {
    submitted_at: string | null;
    declined_at?: string | null;
}

export interface TierCountDto {
    done: number;
    total: number;
}

export interface TierScoresDto {
    SELF: number | null;
    MANAGER: number | null;
    PEER: number | null;
    SUBORDINATE: number | null;
}

export interface CompetencySubfactorDto {
    name: string;
    score: number | null;
}

export interface OverviewCompetencyScoreDto {
    code: string;
    name: string;
    score: number | null;
    tiers: TierScoresDto;
    subfactors: CompetencySubfactorDto[];
}

export interface CompetencyScoreDto extends OverviewCompetencyScoreDto {
    org_avg: number | null;
}

export interface OverviewResultListItemDto {
    empno: string;
    name: string;
    dept_code: string | null;
    department: string;
    pos_code: string | null;
    position: string;
    performance_score: number;
    potential_percent: number;
    group: number | null;
    status: string;
    tier_scores: TierScoresDto;
    competency_scores: OverviewCompetencyScoreDto[];
}

export interface QuestionBreakdownDto {
    category_name: string;
    question_text: string;
    sum: number;
    avg: number | null;
    scores: {
        SELF: number | null;
        SUPERIOR: number | null;
        PEERS: Record<string, number | null>;
        SUBORDINATES: Record<string, number | null>;
    };
    reasons: Array<{
        tag: string;
        score: number | null;
        reason: string;
    }>;
}

export interface OverviewResultDto {
    empno: string;
    name: string;
    position: string;
    department: string;
    group: number | null;
    performance_score: number | null;
    potential_percent: number | null;
    superior_name: string | null;
    peer_codes: string[];
    subordinate_codes: string[];
    tier_scores: TierScoresDto;
    evaluator_counts: {
        SELF: TierCountDto;
        MANAGER: TierCountDto;
        PEER: TierCountDto;
        SUBORDINATE: TierCountDto;
    };
    competency_scores: CompetencyScoreDto[];
    question_breakdown: QuestionBreakdownDto[];
    comments: {
        strengths: Array<{ tier: string; text: string }>;
        improvements: Array<{ tier: string; text: string }>;
    };
}
