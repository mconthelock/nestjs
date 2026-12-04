export type MasterkeyScope = 'twi' | 'voice';

export const ALL_MASTERKEY_SCOPES: MasterkeyScope[] = ['twi', 'voice'];

const GROUP_CODE_SCOPES: Record<string, MasterkeyScope[]> = {
    HRM: ['twi'],
    HRD: ['voice'],
    ADM: ['twi', 'voice'],
};

export function normalizeGroupCode(groupCode?: string | null): string {
    return (groupCode || '').trim().toUpperCase();
}

export function getAllowedScopesForGroupCode(groupCode?: string | null): MasterkeyScope[] {
    const normalized = normalizeGroupCode(groupCode);
    return GROUP_CODE_SCOPES[normalized] ? [...GROUP_CODE_SCOPES[normalized]] : [];
}

export function isGroupCodeAllowedForScope(
    groupCode: string | null | undefined,
    scope: MasterkeyScope,
): boolean {
    return getAllowedScopesForGroupCode(groupCode).includes(scope);
}

export function resolveScopeFromLocation(location?: string | null): MasterkeyScope | null {
    const normalized = (location || '').trim().toLowerCase();
    if (!normalized) return null;
    if (normalized.includes('voice')) return 'voice';
    if (normalized.includes('twi') || normalized.includes('promote')) return 'twi';
    return null;
}

export function resolveScopeFromTarget(target?: string | null): MasterkeyScope | null {
    return resolveScopeFromLocation(target);
}

export function getKeyCookieName(scope?: MasterkeyScope): string {
    const baseName = process.env.KEY_COOKIE_NAME || 'hradmin_key';
    return scope ? `${baseName}_${scope}` : baseName;
}
