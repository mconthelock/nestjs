import { SetMetadata } from '@nestjs/common';

export const REQUIRE_PERMISSION_KEY = 'require_permission';

export interface PermissionRequirement {
    keys: string[];
    mode: 'any' | 'all';
}

/**
 * Require at least ONE of the given permission keys (e.g. `@RequirePermission('vendor:read_full', 'vendor:read_basic')`).
 */
export const RequirePermission = (...keys: string[]) =>
    SetMetadata<string, PermissionRequirement>(REQUIRE_PERMISSION_KEY, { keys, mode: 'any' });

/**
 * Require ALL of the given permission keys.
 */
export const RequireAllPermissions = (...keys: string[]) =>
    SetMetadata<string, PermissionRequirement>(REQUIRE_PERMISSION_KEY, { keys, mode: 'all' });
