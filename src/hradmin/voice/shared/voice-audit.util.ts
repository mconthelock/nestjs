import { EntityManager } from 'typeorm';

import { VOICE_AUDIT_LOGS } from 'src/common/Entities/hradmin/table/VOICE_AUDIT_LOGS.entity';

export const VOICE_AUDIT_ACTION_TYPES = [
    'VIEW_DETAIL',
    'VIEW_REPORT',
    'SAVE_DRAFT',
    'SUBMIT_EVAL',
    'ADMIN_PAPER_ENTRY',
    'EXPORT_DATA',
    'REVEAL_DECRYPT',
    'KEY_ROTATE',
] as const;

export type VoiceAuditActionType = (typeof VOICE_AUDIT_ACTION_TYPES)[number];

export const VOICE_AUDIT_ACTOR_ROLES = [
    'EVALUATOR',
    'HR_ADMIN',
    'SUPER_ADMIN',
    'SYSTEM',
] as const;

export type VoiceAuditActorRole = (typeof VOICE_AUDIT_ACTOR_ROLES)[number];

const VALID_ACTION_SET = new Set<string>(VOICE_AUDIT_ACTION_TYPES);
const VALID_ROLE_SET = new Set<string>(VOICE_AUDIT_ACTOR_ROLES);

export function resolveVoiceActor(
    ...candidates: Array<string | number | null | undefined>
): string {
    for (const candidate of candidates) {
        if (candidate === null || candidate === undefined) {
            continue;
        }
        const trimmed = String(candidate).trim();
        if (trimmed.length > 0) {
            return trimmed;
        }
    }
    return 'SYSTEM';
}

export function normalizeVoiceAuditRole(
    role?: string | null,
    actor?: string | null,
): VoiceAuditActorRole {
    const normalized = typeof role === 'string' ? role.trim().toUpperCase() : '';
    if (VALID_ROLE_SET.has(normalized)) {
        return normalized as VoiceAuditActorRole;
    }
    if (normalized === 'SUPERADMIN') {
        return 'SUPER_ADMIN';
    }
    if (normalized === 'HRD' || normalized === 'HR' || normalized === 'ADMIN') {
        return 'HR_ADMIN';
    }
    if (normalized === 'USER' || normalized === 'EMPLOYEE') {
        return 'EVALUATOR';
    }
    return actor && actor.toUpperCase() === 'SYSTEM' ? 'SYSTEM' : 'HR_ADMIN';
}

export function normalizeVoiceAuditAction(actionType?: string | null): {
    actionType: VoiceAuditActionType;
    originalAction?: string;
} {
    const normalized = typeof actionType === 'string' ? actionType.trim().toUpperCase() : '';
    if (VALID_ACTION_SET.has(normalized)) {
        return { actionType: normalized as VoiceAuditActionType };
    }
    return {
        actionType: 'ADMIN_PAPER_ENTRY',
        originalAction: normalized || undefined,
    };
}

export interface VoiceAuditContext {
    actor: string;
    role: VoiceAuditActorRole;
    ipAddress?: string | null;
    userAgent?: string | null;
}

export function extractVoiceAuditContext(req?: any): VoiceAuditContext {
    const user = req?.user;
    const actor = resolveVoiceActor(
        user?.userid,
        user?.user?.users,
        user?.SEMPNO,
        user?.empno,
        user?.username,
        user?.id,
        typeof req?.headers?.['x-user-id'] === 'string' ? req.headers['x-user-id'] : undefined,
    );

    const rawRole =
        user?.groupCode ||
        user?.user?.groupCode ||
        user?.role ||
        (typeof req?.headers?.['x-user-role'] === 'string'
            ? req.headers['x-user-role']
            : undefined);

    const role = normalizeVoiceAuditRole(rawRole, actor);

    const forwardedFor = req?.headers?.['x-forwarded-for'];
    const ipAddress =
        (typeof forwardedFor === 'string' ? forwardedFor.split(',')[0]?.trim() : undefined) ||
        req?.ip ||
        req?.socket?.remoteAddress ||
        null;

    const userAgent =
        typeof req?.headers?.['user-agent'] === 'string' ? req.headers['user-agent'] : null;

    return {
        actor,
        role,
        ipAddress,
        userAgent,
    };
}

export interface WriteVoiceAuditLogParams {
    ACTOR_EMPNO?: string | null;
    ACTOR_ROLE?: string | null;
    ACTION_TYPE: string;
    TARGET_TABLE: string;
    TARGET_RECORD_ID?: number | null;
    PERIOD_ID?: number | null;
    TARGET_EMPNO_HASH?: string | null;
    IP_ADDRESS?: string | null;
    USER_AGENT?: string | null;
    DETAIL_NOTE?: string | null;
}

export async function writeVoiceAuditLog(
    manager: EntityManager,
    params: WriteVoiceAuditLogParams,
): Promise<VOICE_AUDIT_LOGS> {
    const repo = manager.getRepository(VOICE_AUDIT_LOGS);
    const actorEmpno = resolveVoiceActor(params.ACTOR_EMPNO);
    const actorRole = normalizeVoiceAuditRole(params.ACTOR_ROLE, actorEmpno);
    const { actionType, originalAction } = normalizeVoiceAuditAction(params.ACTION_TYPE);

    const rawNote = params.DETAIL_NOTE?.trim() || '';
    const detailNote = originalAction
        ? `[${originalAction}]${rawNote ? ` ${rawNote}` : ''}`
        : rawNote || null;

    const entry = repo.create({
        ACTOR_EMPNO: actorEmpno,
        ACTOR_ROLE: actorRole,
        ACTION_TYPE: actionType,
        TARGET_TABLE: params.TARGET_TABLE,
        TARGET_RECORD_ID: params.TARGET_RECORD_ID ?? null,
        PERIOD_ID: params.PERIOD_ID ?? null,
        TARGET_EMPNO_HASH: params.TARGET_EMPNO_HASH ?? null,
        IP_ADDRESS: params.IP_ADDRESS ?? null,
        USER_AGENT: params.USER_AGENT ? params.USER_AGENT.slice(0, 500) : null,
        DETAIL_NOTE: detailNote ? detailNote.slice(0, 2000) : null,
        CREATED_AT: new Date(),
    });
    return repo.save(entry);
}
