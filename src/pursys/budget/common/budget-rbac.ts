import {
    CanActivate,
    ExecutionContext,
    ForbiddenException,
    Injectable,
    SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';

export enum BudgetRole {
    ACCOUNTING = 'ACCOUNTING',
    MANAGEMENT = 'MANAGEMENT',
    DEPARTMENT = 'DEPARTMENT',
}

export const BUDGET_ROLES_KEY = 'BUDGET_ROLES';

export const BudgetRoles = (...roles: BudgetRole[]) =>
    SetMetadata(BUDGET_ROLES_KEY, roles);

export interface BudgetActor {
    userId: string | null;
    roles: BudgetRole[];
    isAccounting: boolean;
    isManagement: boolean;
    deptId: string | null;
}

function normalizeRole(raw: string): BudgetRole | null {
    const upper = raw.trim().toUpperCase();
    if (upper === 'ACCOUNTING' || upper === 'ACC' || upper === 'BUDGET_ADMIN') {
        return BudgetRole.ACCOUNTING;
    }
    if (upper === 'MANAGEMENT' || upper === 'MGMT' || upper === 'EXEC') {
        return BudgetRole.MANAGEMENT;
    }
    if (upper === 'DEPARTMENT' || upper === 'DEPT' || upper === 'USER') {
        return BudgetRole.DEPARTMENT;
    }
    return null;
}

export function extractBudgetActor(req: any): BudgetActor {
    const rawRoles: string[] = [];

    const user = req?.user;
    if (Array.isArray(user?.roles)) {
        rawRoles.push(...user.roles.map(String));
    }
    if (typeof user?.role === 'string') {
        rawRoles.push(user.role);
    }
    if (Array.isArray(user?.user?.roles)) {
        rawRoles.push(...user.user.roles.map(String));
    }
    if (typeof user?.user?.role === 'string') {
        rawRoles.push(user.user.role);
    }

    const headerRole =
        req?.headers?.['x-budget-role'] ?? req?.headers?.['x-user-role'];
    if (typeof headerRole === 'string' && headerRole.trim()) {
        rawRoles.push(...headerRole.split(','));
    }

    const roleSet = new Set<BudgetRole>();
    for (const r of rawRoles) {
        const normalized = normalizeRole(r);
        if (normalized) {
            roleSet.add(normalized);
        }
    }

    if (roleSet.size === 0) {
        roleSet.add(BudgetRole.DEPARTMENT);
    }

    const roles = Array.from(roleSet);
    const deptHeader =
        req?.headers?.['x-user-dept'] ?? req?.headers?.['x-dept-id'];
    const deptIdRaw =
        user?.deptId ??
        user?.DEPT_ID ??
        user?.user?.deptId ??
        user?.user?.SDEPCODE ??
        deptHeader ??
        null;

    const userIdRaw =
        user?.userid ??
        user?.userId ??
        user?.sub ??
        req?.headers?.['x-user-id'] ??
        null;

    return {
        userId: userIdRaw ? String(userIdRaw).trim() : null,
        roles,
        isAccounting: roleSet.has(BudgetRole.ACCOUNTING),
        isManagement: roleSet.has(BudgetRole.MANAGEMENT),
        deptId: deptIdRaw ? String(deptIdRaw).trim() : null,
    };
}

@Injectable()
export class BudgetRolesGuard implements CanActivate {
    constructor(private readonly reflector: Reflector) {}

    canActivate(context: ExecutionContext): boolean {
        const requiredRoles = this.reflector.getAllAndOverride<BudgetRole[]>(
            BUDGET_ROLES_KEY,
            [context.getHandler(), context.getClass()],
        );
        if (!requiredRoles || requiredRoles.length === 0) {
            return true;
        }

        const req = context.switchToHttp().getRequest();
        const actor = extractBudgetActor(req);
        const allowed = requiredRoles.some((role) =>
            actor.roles.includes(role),
        );
        if (!allowed) {
            throw new ForbiddenException(
                `Requires one of roles: ${requiredRoles.join(', ')}`,
            );
        }
        return true;
    }
}
