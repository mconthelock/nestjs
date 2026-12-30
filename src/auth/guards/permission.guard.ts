import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AppPermissionsService, EffectivePermissions } from 'src/docinv/app-permissions/app-permissions.service';
import { PermissionRequirement, REQUIRE_PERMISSION_KEY } from '../decorators/require-permission.decorator';

export interface PermissionAwareRequest {
    user?: {
        userid?: string;
        user?: {
            users?: string;
            group?: number;
            groupCode?: string;
            apps?: number;
        };
    };
    permissions?: EffectivePermissions;
}

@Injectable()
export class PermissionGuard implements CanActivate {
    constructor(
        private readonly reflector: Reflector,
        private readonly appPermissions: AppPermissionsService,
    ) {}

    async canActivate(context: ExecutionContext): Promise<boolean> {
        const requirement = this.reflector.getAllAndOverride<PermissionRequirement>(
            REQUIRE_PERMISSION_KEY,
            [context.getHandler(), context.getClass()],
        );

        const req = context.switchToHttp().getRequest<PermissionAwareRequest>();
        const jwtUser = req.user?.user;
        const userId = req.user?.userid ?? jwtUser?.users;
        const groupId = Number(jwtUser?.group);
        const program = Number(jwtUser?.apps);

        if (!requirement || !requirement.keys.length) {
            if (userId && program && !Number.isNaN(groupId)) {
                req.permissions = await this.appPermissions.resolveEffectivePermissions(program, groupId, userId);
            }
            return true;
        }

        if (!userId || !program || Number.isNaN(groupId)) {
            throw new UnauthorizedException('Missing authenticated user context for permission check.');
        }

        const effective = await this.appPermissions.resolveEffectivePermissions(program, groupId, userId);
        req.permissions = effective;

        const hasAccess =
            requirement.mode === 'all'
                ? requirement.keys.every((k) => Boolean(effective[k]))
                : requirement.keys.some((k) => Boolean(effective[k]));

        if (!hasAccess) {
            throw new ForbiddenException(
                `Missing required permission (${requirement.mode}: ${requirement.keys.join(', ')})`,
            );
        }

        return true;
    }
}
