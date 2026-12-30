import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { APP_PERMISSIONS } from 'src/common/Entities/docinv/table/APP_PERMISSIONS.entity';
import { APP_PERMISSIONS_GROUP, DataScope } from 'src/common/Entities/docinv/table/APP_PERMISSIONS_GROUP.entity';
import { APP_PERMISSIONS_USER, PermissionEffect } from 'src/common/Entities/docinv/table/APP_PERMISSIONS_USER.entity';

@Injectable()
export class AppPermissionsRepository extends BaseRepository {
    constructor(@InjectDataSource('mitsuConnection') ds: DataSource) {
        super(ds);
    }

    findMasters(program: number) {
        return this.getRepository(APP_PERMISSIONS).find({
            where: { PROGRAM: program },
            order: { MODULE: 'ASC', PERM_KEY: 'ASC' },
        });
    }

    saveMaster(data: Partial<APP_PERMISSIONS>) {
        const repo = this.getRepository(APP_PERMISSIONS);
        return repo.save(repo.create({ ...data, UPDATED_AT: new Date() }));
    }

    deleteMaster(program: number, permKey: string) {
        return this.getRepository(APP_PERMISSIONS).delete({ PROGRAM: program, PERM_KEY: permKey });
    }

    findGroupPermissions(program: number, groupId: number) {
        return this.getRepository(APP_PERMISSIONS_GROUP).find({
            where: { PROGRAM: program, GROUP_ID: groupId },
            order: { PERM_KEY: 'ASC' },
        });
    }

    async replaceGroupPermissions(
        program: number,
        groupId: number,
        items: Array<{ permKey: string; dataScope: DataScope }>,
        updatedBy?: string,
    ) {
        const repo = this.getRepository(APP_PERMISSIONS_GROUP);
        await repo.delete({ PROGRAM: program, GROUP_ID: groupId });
        if (!items.length) return [];
        const now = new Date();
        const entities = items.map((item) =>
            repo.create({
                PROGRAM: program,
                GROUP_ID: groupId,
                PERM_KEY: item.permKey,
                DATA_SCOPE: item.dataScope,
                UPDATED_BY: updatedBy ?? null,
                UPDATED_AT: now,
            }),
        );
        return repo.save(entities);
    }

    findUserOverrides(program: number, userId: string) {
        return this.getRepository(APP_PERMISSIONS_USER).find({
            where: { PROGRAM: program, USERS_ID: userId },
            order: { PERM_KEY: 'ASC' },
        });
    }

    upsertUserOverride(data: {
        program: number;
        userId: string;
        permKey: string;
        effect: PermissionEffect;
        dataScope?: DataScope | null;
        remark?: string | null;
        updatedBy?: string | null;
    }) {
        const repo = this.getRepository(APP_PERMISSIONS_USER);
        return repo.save(
            repo.create({
                PROGRAM: data.program,
                USERS_ID: data.userId,
                PERM_KEY: data.permKey,
                EFFECT: data.effect,
                DATA_SCOPE: data.effect === 'DENY' ? null : (data.dataScope ?? 'DEPT'),
                REMARK: data.remark ?? null,
                UPDATED_BY: data.updatedBy ?? null,
                UPDATED_AT: new Date(),
            }),
        );
    }

    deleteUserOverride(program: number, userId: string, permKey: string) {
        return this.getRepository(APP_PERMISSIONS_USER).delete({
            PROGRAM: program,
            USERS_ID: userId,
            PERM_KEY: permKey,
        });
    }
}
