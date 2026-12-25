import {
    BadRequestException,
    ConflictException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import { PROGRAM_MODULE_REV } from 'src/common/Entities/docinv/table/PROGRAM_MODULE_REV.entity';
import { FORM } from 'src/common/Entities/webform/table/FORM.entity';
import {
    CreateBaselineRevisionDto,
    CreateModuleDto,
    CreateProgramDto,
    SearchModuleDto,
    SearchProgramDto,
    UpdateModuleDto,
    UpdateProgramDto,
    UpdateRevisionDto,
} from './dto/program.dto';
import { ProgramRepository, SpecFormKey5 } from './program.repository';

export const DEV_TYPE_CODE_SUFFIX: Record<string, string> = {
    '1': 'P', // Web / Windows Application
    '2': 'B', // IS Task Scheduler (Batch)
    '3': 'R', // RPA / Automation
    '4': 'A', // AS400 Application
};

/**
 * Division / Organization owners matching `form/application/libraries/FormDept.php`
 * (used by `formmst` in the `form` project).
 */
export const FORM_DEPT_OWNERS: ReadonlyArray<{
    id: number;
    code: string;
    name: string;
    link: ReadonlyArray<string>;
}> = [
    { id: 1, code: 'gp', name: 'GA & HR Form', link: ['030101', '020601'] },
    { id: 2, code: 'mfg', name: 'MFG Form', link: ['060101', '060701'] },
    { id: 3, code: 'qa', name: 'QA Form', link: ['000101', '050301', '000301', '000501'] },
    { id: 4, code: 'is', name: 'IS Form', link: ['050601', '050603'] },
    { id: 5, code: 'fe', name: 'FE Form', link: ['051003', '051001'] },
    { id: 6, code: 'ie', name: 'IE Form', link: ['051401', '050401'] },
    { id: 7, code: 'ps', name: 'PS Form', link: ['050501', '050504'] },
    { id: 8, code: 'de', name: 'DED Form', link: ['070101'] },
    { id: 9, code: 'epl', name: 'EPL Form', link: ['070202'] },
    { id: 10, code: 'pur', name: 'PUR Form', link: ['090101', '120101'] },
    { id: 11, code: 'mar', name: 'MAR Form', link: ['110101', '110201', '090301'] },
    { id: 12, code: 'fin', name: 'Fin Form', link: ['080101'] },
];

export function resolveProgramCodePrefix(divCode: string): string {
    const raw = String(divCode || '').trim().toUpperCase();
    if (!raw) return '';
    const owner = FORM_DEPT_OWNERS.find(
        (o) =>
            o.code.toUpperCase() === raw ||
            o.link.some((l) => String(l).trim().toUpperCase() === raw),
    );
    return owner ? owner.code.toUpperCase() : raw;
}

export function generateNextProgramCode(
    divCode: string,
    devType: string,
    existingCodes: string[] = [],
): string {
    const prefix = resolveProgramCodePrefix(divCode);
    const suffix = DEV_TYPE_CODE_SUFFIX[String(devType || '1').trim()] || 'P';
    const escapedPrefix = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`^${escapedPrefix}-(\\d+)${suffix}$`, 'i');

    let maxSeq = 0;
    for (const raw of existingCodes) {
        const match = String(raw || '').trim().match(regex);
        if (match) {
            const num = Number(match[1]);
            if (Number.isFinite(num) && num > maxSeq) maxSeq = num;
        }
    }
    return `${prefix}-${String(maxSeq + 1).padStart(3, '0')}${suffix}`;
}

export function generateNextModuleCode(existingCodes: string[] = []): string {
    let maxSeq = 0;
    for (const raw of existingCodes) {
        const match = String(raw || '').trim().match(/^M(\d+)$/i);
        if (match) {
            const num = Number(match[1]);
            if (Number.isFinite(num) && num > maxSeq) maxSeq = num;
        }
    }
    return `M${String(maxSeq + 1).padStart(3, '0')}`;
}

export function formatRevNo(seq: number): string {
    const safe = Number.isFinite(seq) && seq >= 0 ? Math.floor(seq) : 0;
    return String(safe).padStart(2, '0');
}

function makeFormKeyString(k: {
    NFRMNO?: number | null;
    VORGNO?: string | null;
    CYEAR?: string | null;
    CYEAR2?: string | null;
    NRUNNO?: number | null;
}): string {
    if (!k.NFRMNO || !k.NRUNNO) return '';
    return `${Number(k.NFRMNO)}|${String(k.VORGNO || '').trim()}|${String(k.CYEAR || '').trim()}|${String(k.CYEAR2 || '').trim()}|${Number(k.NRUNNO)}`;
}

function formatSpecFormNo(form?: FORM | null, rev?: PROGRAM_MODULE_REV): string | null {
    const nrunno = form?.NRUNNO ?? rev?.SPEC_NRUNNO;
    const cyear2 = form?.CYEAR2 ?? rev?.SPEC_CYEAR2;
    if (!nrunno) return null;
    const prefix = form?.formmst?.VANAME || 'IS-SPEC';
    const yy = String(cyear2 || '').slice(-2);
    return `${prefix}${yy}-${String(nrunno).padStart(6, '0')}`;
}

@Injectable()
export class ProgramService {
    constructor(private readonly repo: ProgramRepository) {}

    private toNullable(val?: string | null): string | null {
        const s = String(val ?? '').trim();
        return s ? s : null;
    }

    // ========================================================================
    // DIVISIONS (FormDept owners matching formmst + PROGRAM_MST fallback)
    // ========================================================================

    async listDivisions() {
        const progDivs = await this.repo
            .findDistinctProgramDivCodes()
            .catch(() => []);

        const map = new Map<
            string,
            {
                DIVCODE: string;
                DIVNAME: string;
                SDIVCODE: string | null;
                CODE: string | null;
            }
        >();

        for (const owner of FORM_DEPT_OWNERS) {
            for (const link of owner.link) {
                const code = String(link).trim().toUpperCase();
                if (!code || map.has(code)) continue;
                map.set(code, {
                    DIVCODE: code,
                    DIVNAME: owner.name,
                    SDIVCODE: code,
                    CODE: owner.code.toUpperCase(),
                });
            }
        }

        for (const code of progDivs) {
            if (!map.has(code)) {
                map.set(code, {
                    DIVCODE: code,
                    DIVNAME: code,
                    SDIVCODE: null,
                    CODE: null,
                });
            }
        }

        return Array.from(map.values());
    }

    // ========================================================================
    // PROGRAM MASTER CRUD
    // ========================================================================

    async listPrograms(q: SearchProgramDto = {}) {
        const programs = await this.repo.findPrograms(q);
        const countMap = await this.repo.countModulesByProgramIds(
            programs.map((p) => p.PROGRAM_ID),
        );
        return programs.map((p) => ({
            ...p,
            MODULE_COUNT: countMap.get(p.PROGRAM_ID) ?? 0,
        }));
    }

    async createProgram(dto: CreateProgramDto) {
        const name = String(dto.PROGRAM_NAME || '').trim();
        const divCode = String(dto.DIV_CODE || '').trim().toUpperCase();
        const devType = String(dto.DEV_TYPE || '1').trim();
        let code = this.toNullable(dto.PROGRAM_CODE);

        if (!name || !divCode) {
            throw new BadRequestException('PROGRAM_NAME and DIV_CODE are required');
        }

        const dupName = await this.repo.findDuplicateProgramByName(
            divCode,
            devType,
            name,
        );
        if (dupName) {
            throw new ConflictException(
                `Program "${name}" มีอยู่ใน Division ${divCode} แล้ว`,
            );
        }

        if (!code) {
            const prefix = resolveProgramCodePrefix(divCode);
            const existingCodes =
                await this.repo.findProgramCodesByPrefixAndType(
                    prefix,
                    devType,
                );
            code = generateNextProgramCode(divCode, devType, existingCodes);
        } else {
            code = code.toUpperCase();
        }

        const dupCode = await this.repo.findDuplicateProgramByCode(code);
        if (dupCode) {
            throw new ConflictException(`Program Code "${code}" ซ้ำกับโปรแกรมอื่น`);
        }

        const now = new Date();
        const actor = this.toNullable(dto.CREATED_BY) || 'SYSTEM';
        return this.repo.saveProgram({
            PROGRAM_NAME: name,
            PROGRAM_CODE: code,
            DIV_CODE: divCode,
            DEV_TYPE: devType,
            DESCRIPTION: this.toNullable(dto.DESCRIPTION),
            STATUS: '1',
            CREATED_BY: actor,
            CREATED_AT: now,
            UPDATED_BY: actor,
            UPDATED_AT: now,
        });
    }

    async updateProgram(programId: number, dto: UpdateProgramDto) {
        const existing = await this.repo.findProgramById(programId);
        if (!existing) {
            throw new NotFoundException(`Program ID ${programId} not found`);
        }

        const nextName =
            dto.PROGRAM_NAME !== undefined
                ? String(dto.PROGRAM_NAME).trim()
                : existing.PROGRAM_NAME;
        const nextCode =
            dto.PROGRAM_CODE !== undefined
                ? this.toNullable(dto.PROGRAM_CODE)
                : existing.PROGRAM_CODE;
        const nextDiv =
            dto.DIV_CODE !== undefined
                ? String(dto.DIV_CODE).trim().toUpperCase()
                : existing.DIV_CODE;
        const nextDevType =
            dto.DEV_TYPE !== undefined
                ? String(dto.DEV_TYPE).trim()
                : existing.DEV_TYPE;

        if (!nextName || !nextDiv) {
            throw new BadRequestException('PROGRAM_NAME and DIV_CODE cannot be empty');
        }

        const dupName = await this.repo.findDuplicateProgramByName(
            nextDiv,
            nextDevType,
            nextName,
            programId,
        );
        if (dupName) {
            throw new ConflictException(
                `Program "${nextName}" มีอยู่ใน Division ${nextDiv} แล้ว`,
            );
        }

        if (nextCode) {
            const dupCode = await this.repo.findDuplicateProgramByCode(
                nextCode,
                programId,
            );
            if (dupCode) {
                throw new ConflictException(`Program Code "${nextCode}" ซ้ำกับโปรแกรมอื่น`);
            }
        }

        existing.PROGRAM_NAME = nextName;
        existing.PROGRAM_CODE = nextCode;
        existing.DIV_CODE = nextDiv;
        existing.DEV_TYPE = nextDevType;
        if (dto.DESCRIPTION !== undefined) {
            existing.DESCRIPTION = this.toNullable(dto.DESCRIPTION);
        }
        if (dto.STATUS !== undefined) {
            existing.STATUS = dto.STATUS;
        }
        existing.UPDATED_BY =
            this.toNullable(dto.UPDATED_BY) || existing.UPDATED_BY || 'SYSTEM';
        existing.UPDATED_AT = new Date();

        return this.repo.saveProgram(existing);
    }

    async deleteProgram(programId: number) {
        const existing = await this.repo.findProgramById(programId);
        if (!existing) {
            throw new NotFoundException(`Program ID ${programId} not found`);
        }

        const [modCount, specCount] = await Promise.all([
            this.repo.countModulesByProgramId(programId),
            this.repo.countSpecsByProgramId(programId).catch(() => 0),
        ]);

        if (modCount > 0) {
            throw new ConflictException(
                `ไม่สามารถลบ Program "${existing.PROGRAM_NAME}" ได้ เนื่องจากยังมี Module ผูกอยู่ ${modCount} รายการ`,
            );
        }
        if (specCount > 0) {
            throw new ConflictException(
                `ไม่สามารถลบ Program "${existing.PROGRAM_NAME}" ได้ เนื่องจากถูกอ้างอิงในเอกสาร IS-SPEC จำนวน ${specCount} ใบ`,
            );
        }

        await this.repo.deleteProgram(programId);
        return { deleted: true, PROGRAM_ID: programId };
    }

    // ========================================================================
    // MODULE MASTER CRUD
    // ========================================================================

    async listModules(q: SearchModuleDto = {}) {
        const modules = await this.repo.findModules(q);
        if (!modules.length) return [];

        const moduleIds = modules.map((m) => m.MODULE_ID);
        await this.reconcileRevisionsForModules(moduleIds);

        // Reload revisions & modules after reconciliation
        const [freshModules, revisions] = await Promise.all([
            this.repo.findModules(q),
            this.repo.findRevisionsByModuleIds(moduleIds),
        ]);

        const formMap = await this.loadFormMapForRevisions(revisions);
        const revByMod = new Map<number, PROGRAM_MODULE_REV[]>();
        for (const r of revisions) {
            const list = revByMod.get(r.MODULE_ID) || [];
            list.push(r);
            revByMod.set(r.MODULE_ID, list);
        }

        return freshModules.map((mod) => {
            const revs = revByMod.get(mod.MODULE_ID) || [];
            const summary = this.buildRevisionSummary(revs, formMap);
            return {
                ...mod,
                ...summary,
            };
        });
    }

    async createModule(dto: CreateModuleDto) {
        const programId = Number(dto.PROGRAM_ID);
        const name = String(dto.MODULE_NAME || '').trim();
        let code = this.toNullable(dto.MODULE_CODE);

        if (!programId || !name) {
            throw new BadRequestException('PROGRAM_ID and MODULE_NAME are required');
        }

        const program = await this.repo.findProgramById(programId);
        if (!program) {
            throw new NotFoundException(`Program ID ${programId} not found`);
        }

        const dup = await this.repo.findDuplicateModuleByName(programId, name);
        if (dup) {
            throw new ConflictException(
                `Module "${name}" มีอยู่ในโปรแกรม "${program.PROGRAM_NAME}" แล้ว`,
            );
        }

        if (!code) {
            const existingCodes = await this.repo.findModuleCodesByProgram(programId);
            code = generateNextModuleCode(existingCodes);
        } else {
            code = code.toUpperCase();
        }

        const now = new Date();
        const actor = this.toNullable(dto.CREATED_BY) || 'SYSTEM';
        const saved = await this.repo.saveModule({
            PROGRAM_ID: programId,
            MODULE_NAME: name,
            MODULE_CODE: code,
            CURRENT_REV_ID: null,
            CURRENT_REV_NO: null,
            DESCRIPTION: this.toNullable(dto.DESCRIPTION),
            STATUS: '1',
            CREATED_BY: actor,
            CREATED_AT: now,
            UPDATED_BY: actor,
            UPDATED_AT: now,
        });

        return {
            ...saved,
            NEXT_REV_SEQ: 0,
            NEXT_REV_NO: '00',
            IS_BLOCKED: false,
            IN_REVIEW_REV: null,
            CURRENT_REV: null,
            REV_COUNT: 0,
        };
    }

    async updateModule(moduleId: number, dto: UpdateModuleDto) {
        const existing = await this.repo.findModuleById(moduleId);
        if (!existing) {
            throw new NotFoundException(`Module ID ${moduleId} not found`);
        }

        const nextName =
            dto.MODULE_NAME !== undefined
                ? String(dto.MODULE_NAME).trim()
                : existing.MODULE_NAME;
        if (!nextName) {
            throw new BadRequestException('MODULE_NAME cannot be empty');
        }

        const dup = await this.repo.findDuplicateModuleByName(
            existing.PROGRAM_ID,
            nextName,
            moduleId,
        );
        if (dup) {
            throw new ConflictException(`Module "${nextName}" มีอยู่ในโปรแกรมนี้แล้ว`);
        }

        existing.MODULE_NAME = nextName;
        if (dto.MODULE_CODE !== undefined) {
            existing.MODULE_CODE = this.toNullable(dto.MODULE_CODE);
        }
        if (dto.DESCRIPTION !== undefined) {
            existing.DESCRIPTION = this.toNullable(dto.DESCRIPTION);
        }
        if (dto.STATUS !== undefined) {
            existing.STATUS = dto.STATUS;
        }
        existing.UPDATED_BY =
            this.toNullable(dto.UPDATED_BY) || existing.UPDATED_BY || 'SYSTEM';
        existing.UPDATED_AT = new Date();

        return this.repo.saveModule(existing);
    }

    async deleteModule(moduleId: number) {
        const existing = await this.repo.findModuleById(moduleId);
        if (!existing) {
            throw new NotFoundException(`Module ID ${moduleId} not found`);
        }

        const [revCount, specCount] = await Promise.all([
            this.repo.countRevisionsByModuleId(moduleId),
            this.repo.countSpecsByModuleId(moduleId).catch(() => 0),
        ]);

        if (revCount > 0) {
            throw new ConflictException(
                `ไม่สามารถลบ Module "${existing.MODULE_NAME}" ได้ เนื่องจากยังมีประวัติ Revision ผูกอยู่ ${revCount} รายการ`,
            );
        }
        if (specCount > 0) {
            throw new ConflictException(
                `ไม่สามารถลบ Module "${existing.MODULE_NAME}" ได้ เนื่องจากถูกอ้างอิงในเอกสาร IS-SPEC จำนวน ${specCount} ใบ`,
            );
        }

        await this.repo.deleteModule(moduleId);
        return { deleted: true, MODULE_ID: moduleId };
    }

    // ========================================================================
    // REVISION CONTROL & LIFECYCLE
    // ========================================================================

    /**
     * Reconcile open (DRAFT / IN_REVIEW) revisions with WEBFORM.FORM.CST.
     * Guarantees revisions become EFFECTIVE / REJECTED / CANCELLED even if
     * approval happens in the external Webflow app outside NestJS.
     */
    async reconcileRevisionsForModules(moduleIds: number[]) {
        if (!moduleIds.length) return;
        const openRevs = await this.repo.findOpenRevisionsByModuleIds(moduleIds);
        const linked = openRevs.filter((r) => r.SPEC_NFRMNO && r.SPEC_NRUNNO);
        if (!linked.length) return;

        const formMap = await this.loadFormMapForRevisions(linked);
        for (const rev of linked) {
            const key = makeFormKeyString({
                NFRMNO: rev.SPEC_NFRMNO,
                VORGNO: rev.SPEC_VORGNO,
                CYEAR: rev.SPEC_CYEAR,
                CYEAR2: rev.SPEC_CYEAR2,
                NRUNNO: rev.SPEC_NRUNNO,
            });
            const form = formMap.get(key);
            if (!form) continue;
            await this.applyFormCstToRevision(rev, String(form.CST || '').trim(), 'SYSTEM');
        }
    }

    /**
     * Sync revision status when a Webflow form's CST changes
     * (called via POST /docinv/program/revisions/sync-form from frontend).
     */
    async syncRevisionByFormKey(
        formKey: SpecFormKey5,
        cstOverride?: string,
        actor?: string,
    ) {
        const rev = await this.repo.findRevisionByFormKey(formKey);
        if (!rev) return { synced: false };

        let cst = String(cstOverride ?? '').trim();
        if (!cst) {
            const forms = await this.repo.findFormsByKeys([formKey]);
            cst = String(forms[0]?.CST ?? '').trim();
        }
        if (!cst) return { synced: false };

        const changed = await this.applyFormCstToRevision(
            rev,
            cst,
            actor || 'SYSTEM',
        );
        return { synced: changed, revId: rev.REV_ID, cst };
    }

    private async applyFormCstToRevision(
        rev: PROGRAM_MODULE_REV,
        cst: string,
        actor?: string,
    ): Promise<boolean> {
        // WEBFORM.FORM.CST: '0'=Draft, '1'=Running, '2'=Approved, '3'=Rejected, '4'=Cancelled
        if (cst === '2' && rev.REV_STATUS !== 'EFFECTIVE') {
            await this.repo.promoteRevisionToEffective(rev, actor);
            return true;
        }
        if (cst === '3' && rev.REV_STATUS !== 'REJECTED') {
            await this.repo.updateRevisionStatus(rev.REV_ID, 'REJECTED', actor);
            return true;
        }
        if (cst === '4' && rev.REV_STATUS !== 'CANCELLED') {
            await this.repo.updateRevisionStatus(rev.REV_ID, 'CANCELLED', actor);
            return true;
        }
        if (cst === '1' && rev.REV_STATUS === 'DRAFT') {
            await this.repo.updateRevisionStatus(rev.REV_ID, 'IN_REVIEW', actor);
            return true;
        }
        return false;
    }

    async getModuleRevisions(moduleId: number) {
        const mod = await this.repo.findModuleById(moduleId);
        if (!mod) {
            throw new NotFoundException(`Module ID ${moduleId} not found`);
        }

        await this.reconcileRevisionsForModules([moduleId]);

        const [freshMod, revisions] = await Promise.all([
            this.repo.findModuleById(moduleId),
            this.repo.findRevisionsByModuleId(moduleId),
        ]);
        const formMap = await this.loadFormMapForRevisions(revisions);
        const summary = this.buildRevisionSummary(revisions, formMap);

        const referencedPrevIds = new Set(
            revisions
                .map((r) => r.PREV_REV_ID)
                .filter((id): id is number => id !== null && id !== undefined),
        );
        const enriched = revisions.map((r) => {
            const hasSpecLink = Boolean(r.SPEC_NFRMNO && r.SPEC_NRUNNO);
            const hasChildRev = referencedPrevIds.has(r.REV_ID);
            const canDelete =
                !hasSpecLink && !hasChildRev && r.REV_STATUS !== 'IN_REVIEW';
            return {
                ...this.enrichRevision(r, formMap),
                HAS_SPEC_LINK: hasSpecLink,
                HAS_CHILD_REV: hasChildRev,
                CAN_DELETE: canDelete,
            };
        });
        return {
            module: freshMod,
            ...summary,
            revisions: enriched,
        };
    }

    /**
     * Validate & reserve the next 2-digit revision (00, 01, 02, ...) for an IS-SPEC submission.
     * BLOCKS if the module currently has an IN_REVIEW revision.
     */
    async createRevisionForSpec(params: {
        moduleId: number;
        revMessage?: string | null;
        formKey: SpecFormKey5;
        draft: boolean;
        actor?: string | null;
    }) {
        const moduleId = Number(params.moduleId);
        const mod = await this.repo.findModuleById(moduleId);
        if (!mod) {
            throw new NotFoundException(`Module ID ${moduleId} not found in DOCINV.PROGRAM_MODULE`);
        }

        await this.reconcileRevisionsForModules([moduleId]);

        const revisions = await this.repo.findRevisionsByModuleId(moduleId);
        const formMap = await this.loadFormMapForRevisions(revisions);
        const summary = this.buildRevisionSummary(revisions, formMap);

        // Hard BLOCK if another revision is currently IN_REVIEW
        if (summary.IS_BLOCKED && summary.IN_REVIEW_REV) {
            const blk = summary.IN_REVIEW_REV;
            const formLabel = blk.FORM_NO ? ` (${blk.FORM_NO})` : '';
            throw new BadRequestException(
                `Module "${mod.MODULE_NAME}" มี Revision ${blk.REV_NO}${formLabel} รออนุมัติอยู่ ไม่สามารถเปิด Revision ซ้อนได้จนกว่าใบงานเดิมจะเสร็จสิ้น`,
            );
        }

        const now = new Date();
        const actor = this.toNullable(params.actor) || 'SYSTEM';
        const saved = await this.repo.saveRevision({
            MODULE_ID: moduleId,
            REV_SEQ: summary.NEXT_REV_SEQ,
            REV_NO: summary.NEXT_REV_NO,
            PREV_REV_ID: summary.CURRENT_REV?.REV_ID ?? null,
            REV_STATUS: params.draft ? 'DRAFT' : 'IN_REVIEW',
            REV_MESSAGE: this.toNullable(params.revMessage),
            EFFECTIVE_DATE: null,
            SPEC_NFRMNO: Number(params.formKey.NFRMNO),
            SPEC_VORGNO: String(params.formKey.VORGNO).trim(),
            SPEC_CYEAR: String(params.formKey.CYEAR).trim(),
            SPEC_CYEAR2: String(params.formKey.CYEAR2).trim(),
            SPEC_NRUNNO: Number(params.formKey.NRUNNO),
            CREATED_BY: actor,
            CREATED_AT: now,
            UPDATED_BY: actor,
            UPDATED_AT: now,
        });

        return {
            revision: saved,
            module: mod,
            program: mod.program,
        };
    }

    /**
     * Record a legacy/baseline EFFECTIVE revision directly from the Master screen
     * (without a linked Webflow IS-SPEC form).
     */
    async createBaselineRevision(moduleId: number, dto: CreateBaselineRevisionDto) {
        const mod = await this.repo.findModuleById(moduleId);
        if (!mod) {
            throw new NotFoundException(`Module ID ${moduleId} not found`);
        }

        await this.reconcileRevisionsForModules([moduleId]);
        const revisions = await this.repo.findRevisionsByModuleId(moduleId);
        const formMap = await this.loadFormMapForRevisions(revisions);
        const summary = this.buildRevisionSummary(revisions, formMap);

        if (summary.IS_BLOCKED) {
            throw new BadRequestException(
                `ไม่สามารถเพิ่ม Baseline ได้ เนื่องจากมี Revision ${summary.IN_REVIEW_REV?.REV_NO} รออนุมัติอยู่`,
            );
        }

        const parsedSeq =
            dto.REV_NO !== undefined && /^\d+$/.test(dto.REV_NO.trim())
                ? Number(dto.REV_NO.trim())
                : summary.NEXT_REV_SEQ;
        const revNo = formatRevNo(parsedSeq);

        const now = new Date();
        const actor = this.toNullable(dto.CREATED_BY) || 'ADMIN';
        const saved = await this.repo.saveRevision({
            MODULE_ID: moduleId,
            REV_SEQ: parsedSeq,
            REV_NO: revNo,
            PREV_REV_ID: summary.CURRENT_REV?.REV_ID ?? null,
            REV_STATUS: 'DRAFT',
            REV_MESSAGE: this.toNullable(dto.REV_MESSAGE) || 'Baseline revision',
            EFFECTIVE_DATE: null,
            CREATED_BY: actor,
            CREATED_AT: now,
            UPDATED_BY: actor,
            UPDATED_AT: now,
        });

        await this.repo.promoteRevisionToEffective(saved, actor);
        return this.getModuleRevisions(moduleId);
    }

    async updateRevision(revId: number, dto: UpdateRevisionDto) {
        const existing = await this.repo.findRevisionById(revId);
        if (!existing) {
            throw new NotFoundException(`Revision ID ${revId} not found`);
        }

        const hasSpecLink = Boolean(existing.SPEC_NFRMNO && existing.SPEC_NRUNNO);
        if (dto.REV_NO !== undefined) {
            if (hasSpecLink) {
                throw new BadRequestException(
                    'ไม่สามารถแก้ไขเลข Revision ของรายการที่ผูกกับเอกสาร IS-SPEC ได้',
                );
            }
            const trimmed = dto.REV_NO.trim();
            if (!/^\d+$/.test(trimmed)) {
                throw new BadRequestException('REV_NO must be numeric (e.g. 00, 01)');
            }
            existing.REV_SEQ = Number(trimmed);
            existing.REV_NO = formatRevNo(existing.REV_SEQ);
        }

        if (dto.REV_MESSAGE !== undefined) {
            existing.REV_MESSAGE = this.toNullable(dto.REV_MESSAGE);
        }

        const actor = this.toNullable(dto.UPDATED_BY) || existing.UPDATED_BY || 'SYSTEM';
        existing.UPDATED_BY = actor;
        existing.UPDATED_AT = new Date();

        const saved = await this.repo.saveRevision(existing);

        if (saved.REV_STATUS === 'EFFECTIVE') {
            await this.repo.clearOrRestoreModuleCurrentRev(
                saved.MODULE_ID,
                saved,
                actor,
            );
        }

        return this.getModuleRevisions(saved.MODULE_ID);
    }

    async deleteRevision(revId: number, actor?: string) {
        const existing = await this.repo.findRevisionById(revId);
        if (!existing) {
            throw new NotFoundException(`Revision ID ${revId} not found`);
        }

        if (existing.SPEC_NFRMNO && existing.SPEC_NRUNNO) {
            throw new ConflictException(
                `ไม่สามารถลบ Rev ${existing.REV_NO} ได้ เนื่องจากผูกกับเอกสาร IS-SPEC`,
            );
        }
        if (existing.REV_STATUS === 'IN_REVIEW') {
            throw new ConflictException(
                `ไม่สามารถลบ Rev ${existing.REV_NO} ที่กำลังอยู่ในสถานะ In Review ได้`,
            );
        }

        const childCount = await this.repo.countChildRevisions(revId);
        if (childCount > 0) {
            throw new ConflictException(
                `ไม่สามารถลบ Rev ${existing.REV_NO} ได้ เนื่องจากมี Revision ถัดไปอ้างอิงอยู่ ${childCount} รายการ`,
            );
        }

        const moduleId = existing.MODULE_ID;
        const wasEffective = existing.REV_STATUS === 'EFFECTIVE';
        const prevRev = existing.PREV_REV_ID
            ? await this.repo.findRevisionById(existing.PREV_REV_ID)
            : null;

        await this.repo.deleteRevision(revId);

        if (wasEffective) {
            await this.repo.clearOrRestoreModuleCurrentRev(
                moduleId,
                prevRev,
                this.toNullable(actor) || 'SYSTEM',
            );
        }

        return {
            deleted: true,
            REV_ID: revId,
            ...(await this.getModuleRevisions(moduleId)),
        };
    }

    // ========================================================================
    // INTERNAL HELPERS
    // ========================================================================

    private async loadFormMapForRevisions(revisions: PROGRAM_MODULE_REV[]) {
        const keys: SpecFormKey5[] = [];
        for (const r of revisions) {
            if (r.SPEC_NFRMNO && r.SPEC_NRUNNO) {
                keys.push({
                    NFRMNO: r.SPEC_NFRMNO,
                    VORGNO: r.SPEC_VORGNO,
                    CYEAR: r.SPEC_CYEAR,
                    CYEAR2: r.SPEC_CYEAR2,
                    NRUNNO: r.SPEC_NRUNNO,
                });
            }
        }
        const forms = await this.repo.findFormsByKeys(keys);
        const map = new Map<string, FORM>();
        for (const f of forms) {
            map.set(makeFormKeyString(f), f);
        }
        return map;
    }

    private enrichRevision(r: PROGRAM_MODULE_REV, formMap: Map<string, FORM>) {
        const key = makeFormKeyString({
            NFRMNO: r.SPEC_NFRMNO,
            VORGNO: r.SPEC_VORGNO,
            CYEAR: r.SPEC_CYEAR,
            CYEAR2: r.SPEC_CYEAR2,
            NRUNNO: r.SPEC_NRUNNO,
        });
        const form = key ? formMap.get(key) : undefined;
        return {
            ...r,
            FORM_NO: formatSpecFormNo(form, r),
            FORM_CST: form?.CST ?? null,
            VFORMPAGE: form?.formmst?.VFORMPAGE ?? null,
        };
    }

    private buildRevisionSummary(
        revisions: PROGRAM_MODULE_REV[],
        formMap: Map<string, FORM>,
    ) {
        const effectiveRevs = revisions.filter((r) => r.REV_STATUS === 'EFFECTIVE');
        const currentRaw = effectiveRevs[0] || null;
        const inReviewRaw =
            revisions.find((r) => r.REV_STATUS === 'IN_REVIEW') || null;

        const maxEffectiveSeq = effectiveRevs.reduce(
            (max, r) => Math.max(max, Number(r.REV_SEQ)),
            -1,
        );
        const nextRevSeq = maxEffectiveSeq + 1;

        return {
            CURRENT_REV: currentRaw ? this.enrichRevision(currentRaw, formMap) : null,
            IN_REVIEW_REV: inReviewRaw
                ? this.enrichRevision(inReviewRaw, formMap)
                : null,
            IS_BLOCKED: Boolean(inReviewRaw),
            NEXT_REV_SEQ: nextRevSeq,
            NEXT_REV_NO: formatRevNo(nextRevSeq),
            REV_COUNT: revisions.length,
        };
    }
}
