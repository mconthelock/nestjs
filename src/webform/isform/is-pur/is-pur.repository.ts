import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { ISPUR_REQUEST } from 'src/common/Entities/webform/table/ISPUR_REQUEST.entity';
import { ISPUR_PERMISSION } from 'src/common/Entities/webform/table/ISPUR_PERMISSION.entity';
import { FLOW } from 'src/common/Entities/webform/table/FLOW.entity';
import { User } from 'src/common/Entities/amec/views/user.entity';
import { Appsuser } from 'src/common/Entities/docinv/table/appsuser.entity';
import { Appsgroup } from 'src/common/Entities/docinv/table/appsgroup.entity';
import { APP_PERMISSIONS } from 'src/common/Entities/docinv/table/APP_PERMISSIONS.entity';
import {
    APP_PERMISSIONS_GROUP,
    DataScope,
} from 'src/common/Entities/docinv/table/APP_PERMISSIONS_GROUP.entity';
import {
    APP_PERMISSIONS_USER,
    PermissionEffect,
} from 'src/common/Entities/docinv/table/APP_PERMISSIONS_USER.entity';
import { FormDto } from 'src/webform/form/dto/form.dto';
import { applyDynamicFilters } from 'src/common/helpers/query.helper';
import {
    FormCompositeKey,
    fetchByFormKeys,
    fetchUsersByEmpNos,
} from '../isform-batch.helper';
import { SearchIsPurDto } from './dto/is-pur.dto';

export interface SpecialPermissionInput {
    PERM_KEY: string;
    EFFECT: PermissionEffect;
    DATA_SCOPE?: DataScope | null;
    REMARK?: string | null;
}

@Injectable()
export class IsPurRepository extends BaseRepository {
    constructor(@InjectDataSource('mitsuConnection') ds: DataSource) {
        super(ds);
    }

    async saveRequest(data: Partial<ISPUR_REQUEST>): Promise<ISPUR_REQUEST> {
        const repo = this.getRepository(ISPUR_REQUEST);
        return repo.save(repo.create(data));
    }

    async findOneRequest(formKey: FormDto): Promise<ISPUR_REQUEST | null> {
        return this.getRepository(ISPUR_REQUEST).findOne({
            where: {
                NFRMNO: formKey.NFRMNO,
                VORGNO: formKey.VORGNO,
                CYEAR: formKey.CYEAR,
                CYEAR2: formKey.CYEAR2,
                NRUNNO: formKey.NRUNNO,
            },
            relations: ['form', 'form.formmst'],
        });
    }

    async searchRequests(q: SearchIsPurDto): Promise<ISPUR_REQUEST[]> {
        const { EMPNO, ...filters } = q || {};
        const qb = this.getRepository(ISPUR_REQUEST)
            .createQueryBuilder('req')
            .leftJoinAndSelect('req.form', 'form')
            .leftJoinAndSelect('form.formmst', 'formmst');

        await applyDynamicFilters(qb, filters, 'req');
        qb.orderBy('req.CYEAR2', 'DESC').addOrderBy('req.NRUNNO', 'DESC');
        return qb.getMany();
    }

    async replaceRequestPermissions(
        formKey: FormDto,
        items: SpecialPermissionInput[],
    ): Promise<ISPUR_PERMISSION[]> {
        const repo = this.getRepository(ISPUR_PERMISSION);
        await repo.delete({
            NFRMNO: formKey.NFRMNO,
            VORGNO: formKey.VORGNO,
            CYEAR: formKey.CYEAR,
            CYEAR2: formKey.CYEAR2,
            NRUNNO: formKey.NRUNNO,
        });

        if (!items.length) return [];

        const deduped = new Map<string, SpecialPermissionInput>();
        for (const item of items) {
            const key = String(item.PERM_KEY ?? '').trim();
            if (!key) continue;
            deduped.set(key, {
                PERM_KEY: key,
                EFFECT: item.EFFECT === 'DENY' ? 'DENY' : 'ALLOW',
                DATA_SCOPE:
                    item.EFFECT === 'DENY'
                        ? null
                        : ((item.DATA_SCOPE ?? 'DEPT') as DataScope),
                REMARK: item.REMARK ? String(item.REMARK).trim() : null,
            });
        }

        const entities = Array.from(deduped.values()).map((item) =>
            repo.create({
                ...formKey,
                PERM_KEY: item.PERM_KEY,
                EFFECT: item.EFFECT,
                DATA_SCOPE: item.DATA_SCOPE,
                REMARK: item.REMARK,
            }),
        );

        return entities.length ? repo.save(entities) : [];
    }

    async findPermissionsByFormKeys(formKeys: FormCompositeKey[]): Promise<ISPUR_PERMISSION[]> {
        return fetchByFormKeys(this.getRepository(ISPUR_PERMISSION), formKeys, {
            PERM_KEY: 'ASC',
        });
    }

    async findFlowsByFormKeys(formKeys: FormCompositeKey[]): Promise<FLOW[]> {
        return fetchByFormKeys(this.getRepository(FLOW), formKeys);
    }

    async findUsersByEmpNos(empNos: (string | null | undefined)[]): Promise<Map<string, User>> {
        return fetchUsersByEmpNos(this.getRepository(User), empNos);
    }

    // -------------------------------------------------------------------------
    // DOCINV / IT Admin Permission Queries & Transactional Provisioning
    // -------------------------------------------------------------------------

    findActiveGroups(program: number): Promise<Appsgroup[]> {
        return this.getRepository(Appsgroup).find({
            where: { PROGRAM: program, GROUP_STATUS: 1 },
            order: { GROUP_ID: 'ASC' },
        });
    }

    findAllGroups(program: number): Promise<Appsgroup[]> {
        return this.getRepository(Appsgroup).find({
            where: { PROGRAM: program },
            order: { GROUP_ID: 'ASC' },
        });
    }

    findActivePermissionMasters(program: number): Promise<APP_PERMISSIONS[]> {
        return this.getRepository(APP_PERMISSIONS).find({
            where: { PROGRAM: program, STATUS: 1 },
            order: { MODULE: 'ASC', PERM_KEY: 'ASC' },
        });
    }

    findAllGroupPermissions(program: number): Promise<APP_PERMISSIONS_GROUP[]> {
        return this.getRepository(APP_PERMISSIONS_GROUP).find({
            where: { PROGRAM: program },
            order: { GROUP_ID: 'ASC', PERM_KEY: 'ASC' },
        });
    }

    findAppUser(program: number, empNo: string): Promise<Appsuser | null> {
        return this.getRepository(Appsuser).findOne({
            where: { PROGRAM: program, USERS_ID: empNo },
        });
    }

    findUserOverrides(program: number, empNo: string): Promise<APP_PERMISSIONS_USER[]> {
        return this.getRepository(APP_PERMISSIONS_USER).find({
            where: { PROGRAM: program, USERS_ID: empNo },
            order: { PERM_KEY: 'ASC' },
        });
    }

    async upsertAppUser(
        program: number,
        empNo: string,
        groupId: number,
    ): Promise<{ action: 'CREATED' | 'UPDATED'; user: Appsuser }> {
        const repo = this.getRepository(Appsuser);
        const existing = await repo.findOne({
            where: { PROGRAM: program, USERS_ID: empNo },
        });

        if (existing) {
            existing.USERS_GROUP = groupId;
            existing.USERS_STATUS = '1';
            const saved = await repo.save(existing);
            return { action: 'UPDATED', user: saved };
        }

        const created = repo.create({
            USERS_ID: empNo,
            PROGRAM: program,
            USERS_GROUP: groupId,
            USERS_STATUS: '1',
            USERS_CREATED: new Date(),
        });
        const saved = await repo.save(created);
        return { action: 'CREATED', user: saved };
    }

    async upsertUserPermissionOverrides(
        program: number,
        empNo: string,
        items: SpecialPermissionInput[],
        updatedBy: string,
    ): Promise<APP_PERMISSIONS_USER[]> {
        if (!items.length) return [];

        const repo = this.getRepository(APP_PERMISSIONS_USER);
        const now = new Date();
        const entities = items.map((item) =>
            repo.create({
                PROGRAM: program,
                USERS_ID: empNo,
                PERM_KEY: item.PERM_KEY,
                EFFECT: item.EFFECT,
                DATA_SCOPE:
                    item.EFFECT === 'DENY'
                        ? null
                        : ((item.DATA_SCOPE ?? 'DEPT') as DataScope),
                REMARK: item.REMARK ?? null,
                UPDATED_BY: updatedBy,
                UPDATED_AT: now,
            }),
        );

        return repo.save(entities);
    }

    async markMailSent(formKey: FormDto, sentAt: Date): Promise<void> {
        await this.getRepository(ISPUR_REQUEST).update(
            {
                NFRMNO: formKey.NFRMNO,
                VORGNO: formKey.VORGNO,
                CYEAR: formKey.CYEAR,
                CYEAR2: formKey.CYEAR2,
                NRUNNO: formKey.NRUNNO,
            },
            { MAIL_SENT_AT: sentAt },
        );
    }
}
