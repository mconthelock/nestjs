import { Injectable, Logger } from '@nestjs/common';
import { DataScope } from 'src/common/Entities/docinv/table/APP_PERMISSIONS_GROUP.entity';
import { AppPermissionsRepository } from './app-permissions.repository';
import {
    ReplaceGroupPermissionsDto,
    SavePermissionMasterDto,
    UpsertUserPermissionDto,
} from './dto/app-permissions.dto';

export type EffectivePermissions = Record<string, DataScope>;

@Injectable()
export class AppPermissionsService {
    private readonly logger = new Logger(AppPermissionsService.name);

    constructor(private readonly repo: AppPermissionsRepository) {}

    /**
     * Resolve effective permissions for a user in an application:
     *   Effective = Active Group Permissions + User ALLOW overrides - User DENY overrides.
     *
     * Gracefully returns `{}` if the new permission tables are not yet migrated in a target DB,
     * keeping existing AuthService logins 100% backward-compatible.
     */
    async resolveEffectivePermissions(
        program: number,
        groupId: number,
        userId: string,
    ): Promise<EffectivePermissions> {
        try {
            const [masters, groupPerms, userOverrides] = await Promise.all([
                this.repo.findMasters(program),
                this.repo.findGroupPermissions(program, groupId),
                this.repo.findUserOverrides(program, userId),
            ]);

            const activeKeys = new Set(
                masters.filter((m) => Number(m.STATUS) === 1).map((m) => m.PERM_KEY),
            );
            const hasMasterCatalog = masters.length > 0;
            const isAllowedKey = (key: string) => !hasMasterCatalog || activeKeys.has(key);

            const effective: EffectivePermissions = {};

            for (const gp of groupPerms) {
                if (isAllowedKey(gp.PERM_KEY)) {
                    effective[gp.PERM_KEY] = gp.DATA_SCOPE;
                }
            }

            for (const uo of userOverrides) {
                if (!isAllowedKey(uo.PERM_KEY)) continue;
                if (uo.EFFECT === 'DENY') {
                    delete effective[uo.PERM_KEY];
                } else if (uo.EFFECT === 'ALLOW') {
                    effective[uo.PERM_KEY] = uo.DATA_SCOPE ?? effective[uo.PERM_KEY] ?? 'DEPT';
                }
            }

            return effective;
        } catch (err) {
            this.logger.warn(
                `Unable to load APP_PERMISSIONS for program=${program}, user=${userId}: ${err?.message ?? err}`,
            );
            return {};
        }
    }

    listPermissions(program: number) {
        return this.repo.findMasters(program);
    }

    savePermission(dto: SavePermissionMasterDto) {
        return this.repo.saveMaster({
            PROGRAM: dto.program,
            PERM_KEY: dto.permKey.trim(),
            MODULE: dto.module.trim().toUpperCase(),
            DESCRIPTION: dto.description?.trim() ?? null,
            STATUS: dto.status ?? 1,
            UPDATED_BY: dto.updatedBy ?? null,
        });
    }

    deletePermission(program: number, permKey: string) {
        return this.repo.deleteMaster(program, permKey);
    }

    getGroupPermissions(program: number, groupId: number) {
        return this.repo.findGroupPermissions(program, groupId);
    }

    replaceGroupPermissions(program: number, groupId: number, dto: ReplaceGroupPermissionsDto) {
        return this.repo.replaceGroupPermissions(program, groupId, dto.items, dto.updatedBy);
    }

    getUserOverrides(program: number, userId: string) {
        return this.repo.findUserOverrides(program, userId);
    }

    upsertUserOverride(program: number, userId: string, dto: UpsertUserPermissionDto) {
        return this.repo.upsertUserOverride({
            program,
            userId,
            permKey: dto.permKey.trim(),
            effect: dto.effect,
            dataScope: dto.dataScope ?? null,
            remark: dto.remark ?? null,
            updatedBy: dto.updatedBy ?? null,
        });
    }

    deleteUserOverride(program: number, userId: string, permKey: string) {
        return this.repo.deleteUserOverride(program, userId, permKey);
    }
}
