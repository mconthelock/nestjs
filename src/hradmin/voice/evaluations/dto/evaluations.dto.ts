import { Type } from 'class-transformer';
import {
    IsIn,
    IsInt,
    IsNumber,
    IsObject,
    IsOptional,
    IsString,
    MaxLength,
    Min,
    ValidateNested,
} from 'class-validator';

export class GetPeriodQueryDto {
    @Type(() => Number)
    @IsInt({ message: 'period_id must be a valid integer' })
    @Min(1, { message: 'period_id must be a positive integer' })
    period_id: number;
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

export class SaveAdminEvaluationResponseDto {
    @IsIn(['DRAFT', 'SUBMITTED'], {
        message: 'status must be either DRAFT or SUBMITTED',
    })
    status: 'DRAFT' | 'SUBMITTED';

    @IsOptional()
    @ValidateNested()
    @Type(() => EnteredByAdminDto)
    entered_by_admin?: EnteredByAdminDto | null;

    @IsOptional()
    @IsString()
    @MaxLength(1000)
    admin_note?: string | null;

    @IsOptional()
    @IsObject({ message: 'answers must be an object keyed by questionId' })
    answers?: Record<string, AdminEvaluationAnswerItemDto>;

    @IsOptional()
    @IsString()
    overall_strength?: string | null;

    @IsOptional()
    @IsString()
    overall_improvement?: string | null;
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
    updated_at: string | null;
    evaluator: EvaluationPersonDto;
    target: EvaluationPersonDto;
}

export interface QuestionScaleDto {
    score: number;
    label: string;
    is_enabled: boolean;
    require_reason: boolean;
}

export interface CategoryBreadcrumbItemDto {
    id: number;
    name: string;
}

export interface AdminEvaluationQuestionDto {
    id: number;
    question_text: string;
    description: string;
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

export interface TierCountDto {
    done: number;
    total: number;
}

export interface CompetencyScoreDto {
    code: string;
    name: string;
    score: number | null;
    org_avg: number | null;
    tiers: {
        SELF: number | null;
        MANAGER: number | null;
        PEER: number | null;
        SUBORDINATE: number | null;
    };
    subfactors: Array<{
        name: string;
        score: number | null;
    }>;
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
    tier_scores: {
        SELF: number | null;
        MANAGER: number | null;
        PEER: number | null;
        SUBORDINATE: number | null;
    };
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
