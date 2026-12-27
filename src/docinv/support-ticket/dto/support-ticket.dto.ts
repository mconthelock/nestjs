import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
    IsIn,
    IsNotEmpty,
    IsNumber,
    IsOptional,
    IsString,
    Max,
    Min,
} from 'class-validator';
import {
    SupportChannel,
    SupportPriority,
    SupportStatus,
} from 'src/common/Entities/docinv/table/SUPPORT_TICKET.entity';

export const SUPPORT_CHANNELS: SupportChannel[] = [
    'PHONE',
    'EMAIL',
    'WALK_IN',
    'CHAT',
];

export const SUPPORT_PRIORITIES: SupportPriority[] = [
    'LOW',
    'NORMAL',
    'HIGH',
    'URGENT',
];

export const SUPPORT_STATUSES: SupportStatus[] = [
    'OPEN',
    'IN_PROGRESS',
    'PENDING_USER',
    'CLOSED',
    'ESCALATED',
];

export const SUPPORT_CATEGORIES = [
    'SOFTWARE',
    'HARDWARE',
    'NETWORK',
    'ACCOUNT_ACCESS',
    'DATA_INQUIRY',
    'PRINTER_PERIPHERAL',
    'OTHER',
] as const;

export class SearchSupportTicketDto {
    @ApiPropertyOptional({ description: 'Fiscal year (Apr..Mar), e.g. 2026' })
    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    FISCAL_YEAR?: number;

    @ApiPropertyOptional({ description: 'Inclusive start date (YYYY-MM-DD)' })
    @IsOptional()
    @IsString()
    DATE_FROM?: string;

    @ApiPropertyOptional({ description: 'Inclusive end date (YYYY-MM-DD)' })
    @IsOptional()
    @IsString()
    DATE_TO?: string;

    @ApiPropertyOptional({ enum: SUPPORT_CHANNELS })
    @IsOptional()
    @IsIn(SUPPORT_CHANNELS)
    CHANNEL?: SupportChannel;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    CATEGORY?: string;

    @ApiPropertyOptional({ enum: SUPPORT_PRIORITY_ENUM() })
    @IsOptional()
    @IsIn(SUPPORT_PRIORITIES)
    PRIORITY?: SupportPriority;

    @ApiPropertyOptional({ enum: SUPPORT_STATUSES })
    @IsOptional()
    @IsIn(SUPPORT_STATUSES)
    STATUS?: SupportStatus;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    SEC_CODE?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    SUPPORT_PIC?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    SEARCH?: string;
}

function SUPPORT_PRIORITY_ENUM() {
    return SUPPORT_PRIORITIES;
}

export class CreateSupportTicketDto {
    @ApiPropertyOptional({
        description: 'Optional unique ticket code; auto-generated (SUP-YYYY-NNNN) if omitted',
    })
    @IsOptional()
    @IsString()
    TICKET_CODE?: string;

    @ApiPropertyOptional({ enum: SUPPORT_CHANNELS, default: 'PHONE' })
    @IsOptional()
    @IsIn(SUPPORT_CHANNELS)
    CHANNEL?: SupportChannel;

    @ApiPropertyOptional({ default: 'SOFTWARE' })
    @IsOptional()
    @IsString()
    CATEGORY?: string;

    @ApiPropertyOptional({ enum: SUPPORT_PRIORITIES, default: 'NORMAL' })
    @IsOptional()
    @IsIn(SUPPORT_PRIORITIES)
    PRIORITY?: SupportPriority;

    @ApiPropertyOptional({ enum: SUPPORT_STATUSES, default: 'CLOSED' })
    @IsOptional()
    @IsIn(SUPPORT_STATUSES)
    STATUS?: SupportStatus;

    @ApiProperty()
    @IsString()
    @IsNotEmpty()
    SUBJECT: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    DESCRIPTION?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    REQUESTER_EMPNO?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    REQUESTER_NAME?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    REQUESTER_DEPT?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    REQUESTER_EXT?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    SYSTEM_NAME?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    PC_NAME?: string;

    @ApiProperty()
    @IsString()
    @IsNotEmpty()
    SUPPORT_PIC: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    SUPPORT_PIC_NAME?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    SEC_CODE?: string;

    @ApiPropertyOptional({ description: 'Date received (YYYY-MM-DD); defaults to today' })
    @IsOptional()
    @IsString()
    RECEIVED_DATE?: string;

    @ApiPropertyOptional({ description: 'Date resolved (YYYY-MM-DD)' })
    @IsOptional()
    @IsString()
    RESOLVED_DATE?: string;

    @ApiPropertyOptional({ default: 0.25 })
    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    @Min(0)
    @Max(200)
    ACTUAL_HOURS?: number;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    ROOT_CAUSE?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    ACTION_TAKEN?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    REF_FORM_NO?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    CREATED_BY?: string;
}

export class UpdateSupportTicketDto {
    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    TICKET_CODE?: string;

    @ApiPropertyOptional({ enum: SUPPORT_CHANNELS })
    @IsOptional()
    @IsIn(SUPPORT_CHANNELS)
    CHANNEL?: SupportChannel;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    CATEGORY?: string;

    @ApiPropertyOptional({ enum: SUPPORT_PRIORITIES })
    @IsOptional()
    @IsIn(SUPPORT_PRIORITIES)
    PRIORITY?: SupportPriority;

    @ApiPropertyOptional({ enum: SUPPORT_STATUSES })
    @IsOptional()
    @IsIn(SUPPORT_STATUSES)
    STATUS?: SupportStatus;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    SUBJECT?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    DESCRIPTION?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    REQUESTER_EMPNO?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    REQUESTER_NAME?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    REQUESTER_DEPT?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    REQUESTER_EXT?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    SYSTEM_NAME?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    PC_NAME?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    SUPPORT_PIC?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    SUPPORT_PIC_NAME?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    SEC_CODE?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    RECEIVED_DATE?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    RESOLVED_DATE?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    @Min(0)
    @Max(200)
    ACTUAL_HOURS?: number;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    ROOT_CAUSE?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    ACTION_TAKEN?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    REF_FORM_NO?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    UPDATED_BY?: string;
}

// ============================================================================
// Common Issue Knowledge Base (KB) DTOs
// ============================================================================

export class SearchSupportIssueKbDto {
    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    CATEGORY?: string;

    @ApiPropertyOptional({ description: 'Filter by tag (comma-separated supported)' })
    @IsOptional()
    @IsString()
    TAG?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    SEARCH?: string;
}

export class CreateSupportIssueKbDto {
    @ApiProperty()
    @IsString()
    @IsNotEmpty()
    TITLE: string;

    @ApiPropertyOptional({ default: 'SOFTWARE' })
    @IsOptional()
    @IsString()
    CATEGORY?: string;

    @ApiPropertyOptional({
        description: 'Comma-separated tags (or string array joined client-side)',
    })
    @IsOptional()
    @IsString()
    TAGS?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    SYSTEM_NAME?: string;

    @ApiPropertyOptional({ default: 0.25 })
    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    @Min(0)
    @Max(200)
    DEFAULT_HOURS?: number;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    ROOT_CAUSE?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    ACTION_TAKEN?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    CREATED_BY?: string;
}

export class UpdateSupportIssueKbDto {
    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    TITLE?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    CATEGORY?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    TAGS?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    SYSTEM_NAME?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @Type(() => Number)
    @IsNumber()
    @Min(0)
    @Max(200)
    DEFAULT_HOURS?: number;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    ROOT_CAUSE?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    ACTION_TAKEN?: string;

    @ApiPropertyOptional()
    @IsOptional()
    @IsString()
    UPDATED_BY?: string;
}
