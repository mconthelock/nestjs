import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, In } from 'typeorm';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { PROGRAM_MST } from 'src/common/Entities/docinv/table/PROGRAM_MST.entity';
import { PROGRAM_MODULE } from 'src/common/Entities/docinv/table/PROGRAM_MODULE.entity';
import {
    PROGRAM_MODULE_REV,
    ProgramRevStatus,
} from 'src/common/Entities/docinv/table/PROGRAM_MODULE_REV.entity';
import { FORM } from 'src/common/Entities/webform/table/FORM.entity';
import { SearchModuleDto, SearchProgramDto } from './dto/program.dto';

export interface SpecFormKey5 {
    NFRMNO: number;
    VORGNO: string;
    CYEAR: string;
    CYEAR2: string;
    NRUNNO: number;
}

@Injectable()
export class ProgramRepository extends BaseRepository {
    constructor(@InjectDataSource('mitsuConnection') ds: DataSource) {
        super(ds);
    }

    // ------------------------------------------------------------------------
    // DIVISION_MSTLST
    // ------------------------------------------------------------------------

    async findDivisions(): Promise<
        Array<{ DIVCODE: string; DIVNAME?: string; SDIVCODE?: string }>
    > {
        return this.manager.query(
            'SELECT DIVCODE, DIVNAME, SDIVCODE FROM DOCINV.DIVISION_MSTLST ORDER BY DIVCODE ASC',
        );
    }

    async findDistinctProgramDivCodes(): Promise<string[]> {
        const rows = await this.getRepository(PROGRAM_MST)
            .createQueryBuilder('p')
            .select('DISTINCT TRIM(p.DIV_CODE)', 'DIV_CODE')
            .orderBy('TRIM(p.DIV_CODE)', 'ASC')
            .getRawMany();
        return rows
            .map((r) => String(r.DIV_CODE || '').trim().toUpperCase())
            .filter(Boolean);
    }

    // ------------------------------------------------------------------------
    // PROGRAM_MST
    // ------------------------------------------------------------------------

    async findPrograms(q: SearchProgramDto = {}) {
        const qb = this.getRepository(PROGRAM_MST)
            .createQueryBuilder('p')
            .orderBy('p.DIV_CODE', 'ASC')
            .addOrderBy('p.PROGRAM_NAME', 'ASC');

        if (q.DIV_CODE?.trim()) {
            qb.andWhere('UPPER(TRIM(p.DIV_CODE)) = :divCode', {
                divCode: q.DIV_CODE.trim().toUpperCase(),
            });
        }
        if (q.DEV_TYPE?.trim()) {
            qb.andWhere('TRIM(p.DEV_TYPE) = :devType', {
                devType: q.DEV_TYPE.trim(),
            });
        }
        if (q.STATUS?.trim()) {
            qb.andWhere('TRIM(p.STATUS) = :status', {
                status: q.STATUS.trim(),
            });
        }
        if (q.SEARCH?.trim()) {
            const kw = `%${q.SEARCH.trim().toUpperCase()}%`;
            qb.andWhere(
                '(UPPER(p.PROGRAM_NAME) LIKE :kw OR UPPER(COALESCE(p.PROGRAM_CODE, \'\')) LIKE :kw)',
                { kw },
            );
        }

        return qb.getMany();
    }

    async findProgramById(programId: number) {
        return this.getRepository(PROGRAM_MST).findOne({
            where: { PROGRAM_ID: programId },
        });
    }

    async findDuplicateProgramByName(
        divCode: string,
        devType: string,
        programName: string,
        excludeId?: number,
    ) {
        const qb = this.getRepository(PROGRAM_MST)
            .createQueryBuilder('p')
            .where('UPPER(TRIM(p.DIV_CODE)) = :divCode', {
                divCode: divCode.trim().toUpperCase(),
            })
            .andWhere('TRIM(p.DEV_TYPE) = :devType', {
                devType: devType.trim(),
            })
            .andWhere('UPPER(TRIM(p.PROGRAM_NAME)) = :name', {
                name: programName.trim().toUpperCase(),
            });

        if (excludeId !== undefined) {
            qb.andWhere('p.PROGRAM_ID <> :excludeId', { excludeId });
        }
        return qb.getOne();
    }

    async findDuplicateProgramByCode(programCode: string, excludeId?: number) {
        const qb = this.getRepository(PROGRAM_MST)
            .createQueryBuilder('p')
            .where('UPPER(TRIM(p.PROGRAM_CODE)) = :code', {
                code: programCode.trim().toUpperCase(),
            });

        if (excludeId !== undefined) {
            qb.andWhere('p.PROGRAM_ID <> :excludeId', { excludeId });
        }
        return qb.getOne();
    }

    async findProgramCodesByPrefixAndType(
        prefix: string,
        devType: string,
    ): Promise<string[]> {
        const rows = await this.getRepository(PROGRAM_MST)
            .createQueryBuilder('p')
            .select('p.PROGRAM_CODE', 'PROGRAM_CODE')
            .where('UPPER(TRIM(p.PROGRAM_CODE)) LIKE :prefixPattern', {
                prefixPattern: `${prefix.trim().toUpperCase()}-%`,
            })
            .andWhere('TRIM(p.DEV_TYPE) = :devType', {
                devType: devType.trim(),
            })
            .andWhere('p.PROGRAM_CODE IS NOT NULL')
            .getRawMany();
        return rows
            .map((r) => String(r.PROGRAM_CODE || '').trim().toUpperCase())
            .filter(Boolean);
    }

    async findProgramCodesByDivAndType(
        divCode: string,
        devType: string,
    ): Promise<string[]> {
        const rows = await this.getRepository(PROGRAM_MST)
            .createQueryBuilder('p')
            .select('p.PROGRAM_CODE', 'PROGRAM_CODE')
            .where('UPPER(TRIM(p.DIV_CODE)) = :divCode', {
                divCode: divCode.trim().toUpperCase(),
            })
            .andWhere('TRIM(p.DEV_TYPE) = :devType', {
                devType: devType.trim(),
            })
            .andWhere('p.PROGRAM_CODE IS NOT NULL')
            .getRawMany();
        return rows
            .map((r) => String(r.PROGRAM_CODE || '').trim().toUpperCase())
            .filter(Boolean);
    }

    async findModuleCodesByProgram(programId: number): Promise<string[]> {
        const rows = await this.getRepository(PROGRAM_MODULE)
            .createQueryBuilder('m')
            .select('m.MODULE_CODE', 'MODULE_CODE')
            .where('m.PROGRAM_ID = :programId', { programId })
            .andWhere('m.MODULE_CODE IS NOT NULL')
            .getRawMany();
        return rows
            .map((r) => String(r.MODULE_CODE || '').trim().toUpperCase())
            .filter(Boolean);
    }

    async saveProgram(data: Partial<PROGRAM_MST>) {
        const repo = this.getRepository(PROGRAM_MST);
        return repo.save(repo.create(data));
    }

    async deleteProgram(programId: number) {
        await this.getRepository(PROGRAM_MST).delete({ PROGRAM_ID: programId });
    }

    async countModulesByProgramId(programId: number): Promise<number> {
        return this.getRepository(PROGRAM_MODULE).count({
            where: { PROGRAM_ID: programId },
        });
    }

    async countSpecsByProgramId(programId: number): Promise<number> {
        const rows = await this.manager.query(
            `SELECT COUNT(*) AS CNT FROM WEBFORM.ISSPEC_REQUEST WHERE TRIM(PROGRAM_ID) = :1`,
            [String(programId)],
        );
        return Number(rows?.[0]?.CNT ?? rows?.[0]?.cnt ?? 0);
    }

    async countModulesByProgramIds(programIds: number[]) {
        if (!programIds.length) return new Map<number, number>();
        const rows = await this.getRepository(PROGRAM_MODULE)
            .createQueryBuilder('m')
            .select('m.PROGRAM_ID', 'PROGRAM_ID')
            .addSelect('COUNT(*)', 'CNT')
            .where('m.PROGRAM_ID IN (:...ids)', { ids: programIds })
            .groupBy('m.PROGRAM_ID')
            .getRawMany();

        const map = new Map<number, number>();
        for (const r of rows) {
            map.set(Number(r.PROGRAM_ID), Number(r.CNT));
        }
        return map;
    }

    // ------------------------------------------------------------------------
    // PROGRAM_MODULE
    // ------------------------------------------------------------------------

    async findModules(q: SearchModuleDto = {}) {
        const qb = this.getRepository(PROGRAM_MODULE)
            .createQueryBuilder('m')
            .leftJoinAndSelect('m.program', 'p')
            .orderBy('m.MODULE_NAME', 'ASC');

        if (q.PROGRAM_ID !== undefined && q.PROGRAM_ID !== null) {
            qb.andWhere('m.PROGRAM_ID = :programId', {
                programId: Number(q.PROGRAM_ID),
            });
        }
        if (q.STATUS?.trim()) {
            qb.andWhere('TRIM(m.STATUS) = :status', {
                status: q.STATUS.trim(),
            });
        }

        return qb.getMany();
    }

    async findModuleById(moduleId: number) {
        return this.getRepository(PROGRAM_MODULE).findOne({
            where: { MODULE_ID: moduleId },
            relations: ['program'],
        });
    }

    async findDuplicateModuleByName(
        programId: number,
        moduleName: string,
        excludeId?: number,
    ) {
        const qb = this.getRepository(PROGRAM_MODULE)
            .createQueryBuilder('m')
            .where('m.PROGRAM_ID = :programId', { programId })
            .andWhere('UPPER(TRIM(m.MODULE_NAME)) = :name', {
                name: moduleName.trim().toUpperCase(),
            });

        if (excludeId !== undefined) {
            qb.andWhere('m.MODULE_ID <> :excludeId', { excludeId });
        }
        return qb.getOne();
    }

    async saveModule(data: Partial<PROGRAM_MODULE>) {
        const repo = this.getRepository(PROGRAM_MODULE);
        return repo.save(repo.create(data));
    }

    async deleteModule(moduleId: number) {
        await this.getRepository(PROGRAM_MODULE).delete({ MODULE_ID: moduleId });
    }

    async countRevisionsByModuleId(moduleId: number): Promise<number> {
        return this.getRepository(PROGRAM_MODULE_REV).count({
            where: { MODULE_ID: moduleId },
        });
    }

    async countSpecsByModuleId(moduleId: number): Promise<number> {
        const rows = await this.manager.query(
            `SELECT COUNT(*) AS CNT FROM WEBFORM.ISSPEC_REQUEST WHERE TRIM(MODULE_ID) = :1`,
            [String(moduleId)],
        );
        return Number(rows?.[0]?.CNT ?? rows?.[0]?.cnt ?? 0);
    }

    // ------------------------------------------------------------------------
    // PROGRAM_MODULE_REV
    // ------------------------------------------------------------------------

    async findRevisionsByModuleIds(moduleIds: number[]) {
        if (!moduleIds.length) return [];
        return this.getRepository(PROGRAM_MODULE_REV).find({
            where: { MODULE_ID: In(moduleIds) },
            order: { REV_SEQ: 'DESC', REV_ID: 'DESC' },
        });
    }

    async findRevisionsByModuleId(moduleId: number) {
        return this.getRepository(PROGRAM_MODULE_REV).find({
            where: { MODULE_ID: moduleId },
            order: { REV_SEQ: 'DESC', REV_ID: 'DESC' },
        });
    }

    async findOpenRevisionsByModuleIds(moduleIds: number[]) {
        if (!moduleIds.length) return [];
        return this.getRepository(PROGRAM_MODULE_REV).find({
            where: {
                MODULE_ID: In(moduleIds),
                REV_STATUS: In(['DRAFT', 'IN_REVIEW'] as ProgramRevStatus[]),
            },
            order: { REV_ID: 'ASC' },
        });
    }

    async findRevisionByFormKey(key: SpecFormKey5) {
        return this.getRepository(PROGRAM_MODULE_REV).findOne({
            where: {
                SPEC_NFRMNO: Number(key.NFRMNO),
                SPEC_VORGNO: String(key.VORGNO).trim(),
                SPEC_CYEAR: String(key.CYEAR).trim(),
                SPEC_CYEAR2: String(key.CYEAR2).trim(),
                SPEC_NRUNNO: Number(key.NRUNNO),
            },
        });
    }

    async findRevisionById(revId: number) {
        return this.getRepository(PROGRAM_MODULE_REV).findOne({
            where: { REV_ID: revId },
        });
    }

    async countChildRevisions(revId: number): Promise<number> {
        return this.getRepository(PROGRAM_MODULE_REV).count({
            where: { PREV_REV_ID: revId },
        });
    }

    async deleteRevision(revId: number) {
        await this.getRepository(PROGRAM_MODULE_REV).delete({ REV_ID: revId });
    }

    async clearOrRestoreModuleCurrentRev(
        moduleId: number,
        nextCurrentRev: PROGRAM_MODULE_REV | null,
        actor?: string,
    ) {
        const now = new Date();
        const revRepo = this.getRepository(PROGRAM_MODULE_REV);
        const modRepo = this.getRepository(PROGRAM_MODULE);

        if (nextCurrentRev) {
            await revRepo.update(
                { REV_ID: nextCurrentRev.REV_ID },
                {
                    REV_STATUS: 'EFFECTIVE',
                    UPDATED_BY: actor || 'SYSTEM',
                    UPDATED_AT: now,
                },
            );
            await modRepo.update(
                { MODULE_ID: moduleId },
                {
                    CURRENT_REV_ID: nextCurrentRev.REV_ID,
                    CURRENT_REV_NO: nextCurrentRev.REV_NO,
                    UPDATED_BY: actor || 'SYSTEM',
                    UPDATED_AT: now,
                },
            );
        } else {
            await modRepo.update(
                { MODULE_ID: moduleId },
                {
                    CURRENT_REV_ID: null,
                    CURRENT_REV_NO: null,
                    UPDATED_BY: actor || 'SYSTEM',
                    UPDATED_AT: now,
                },
            );
        }
    }

    async saveRevision(data: Partial<PROGRAM_MODULE_REV>) {
        const repo = this.getRepository(PROGRAM_MODULE_REV);
        return repo.save(repo.create(data));
    }

    async updateRevisionStatus(
        revId: number,
        status: ProgramRevStatus,
        actor?: string,
    ) {
        const now = new Date();
        await this.getRepository(PROGRAM_MODULE_REV).update(
            { REV_ID: revId },
            {
                REV_STATUS: status,
                UPDATED_BY: actor || 'SYSTEM',
                UPDATED_AT: now,
            },
        );
    }

    /**
     * Atomically supersede previous EFFECTIVE revision(s) for the module,
     * promote `rev` to EFFECTIVE, and update PROGRAM_MODULE.CURRENT_REV_*.
     */
    async promoteRevisionToEffective(rev: PROGRAM_MODULE_REV, actor?: string) {
        const now = new Date();
        const revRepo = this.getRepository(PROGRAM_MODULE_REV);
        const modRepo = this.getRepository(PROGRAM_MODULE);

        // 1. Demote any existing EFFECTIVE revision for this module to SUPERSEDED
        await revRepo
            .createQueryBuilder()
            .update(PROGRAM_MODULE_REV)
            .set({
                REV_STATUS: 'SUPERSEDED',
                UPDATED_BY: actor || 'SYSTEM',
                UPDATED_AT: now,
            })
            .where('MODULE_ID = :moduleId', { moduleId: rev.MODULE_ID })
            .andWhere('REV_STATUS = :status', { status: 'EFFECTIVE' })
            .andWhere('REV_ID <> :revId', { revId: rev.REV_ID })
            .execute();

        // 2. Mark target revision as EFFECTIVE
        await revRepo.update(
            { REV_ID: rev.REV_ID },
            {
                REV_STATUS: 'EFFECTIVE',
                EFFECTIVE_DATE: now,
                UPDATED_BY: actor || 'SYSTEM',
                UPDATED_AT: now,
            },
        );

        // 3. Point module master to the new EFFECTIVE revision
        await modRepo.update(
            { MODULE_ID: rev.MODULE_ID },
            {
                CURRENT_REV_ID: rev.REV_ID,
                CURRENT_REV_NO: rev.REV_NO,
                UPDATED_BY: actor || 'SYSTEM',
                UPDATED_AT: now,
            },
        );
    }

    /**
     * Fetch WEBFORM.FORM (with formmst) for a list of 5-part spec keys.
     */
    async findFormsByKeys(keys: SpecFormKey5[]) {
        if (!keys.length) return [];
        const unique = new Map<string, SpecFormKey5>();
        for (const k of keys) {
            if (!k.NFRMNO || !k.NRUNNO) continue;
            const id = `${k.NFRMNO}|${k.VORGNO}|${k.CYEAR}|${k.CYEAR2}|${k.NRUNNO}`;
            if (!unique.has(id)) unique.set(id, k);
        }
        const list = Array.from(unique.values());
        if (!list.length) return [];

        const qb = this.getRepository(FORM)
            .createQueryBuilder('f')
            .leftJoinAndSelect('f.formmst', 'mst');

        list.forEach((k, idx) => {
            const cond = `(f.NFRMNO = :nf${idx} AND f.VORGNO = :vo${idx} AND f.CYEAR = :cy${idx} AND f.CYEAR2 = :cy2${idx} AND f.NRUNNO = :nr${idx})`;
            const params = {
                [`nf${idx}`]: Number(k.NFRMNO),
                [`vo${idx}`]: String(k.VORGNO).trim(),
                [`cy${idx}`]: String(k.CYEAR).trim(),
                [`cy2${idx}`]: String(k.CYEAR2).trim(),
                [`nr${idx}`]: Number(k.NRUNNO),
            };
            if (idx === 0) qb.where(cond, params);
            else qb.orWhere(cond, params);
        });

        return qb.getMany();
    }
}
