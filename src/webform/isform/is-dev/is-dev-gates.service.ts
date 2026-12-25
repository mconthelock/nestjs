import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ISDEV_DEVELOPER } from 'src/common/Entities/webform/table/ISDEV_DEVELOPER.entity';
import { ISSPEC_REQUEST } from 'src/common/Entities/webform/table/ISSPEC_REQUEST.entity';
import { ISUAT_REQUEST } from 'src/common/Entities/webform/table/ISUAT_REQUEST.entity';
import { ISUAT_CHECKSHEET } from 'src/common/Entities/webform/table/ISUAT_CHECKSHEET.entity';
import { ISUAT_CHECKSHEET_RESULT } from 'src/common/Entities/webform/table/ISUAT_CHECKSHEET_RESULT.entity';
import { ISRLS_REQUEST } from 'src/common/Entities/webform/table/ISRLS_REQUEST.entity';
import { IS_FILE } from 'src/common/Entities/webform/table/IS_FILE.entity';
import { FORM } from 'src/common/Entities/webform/table/FORM.entity';
import { fetchByFormKeys, groupByFormKey } from '../isform-batch.helper';
import { computeUatSummary, UatSummary, UAT_PASS_THRESHOLD_PCT } from '../is-uat/is-uat-summary.helper';
import { CompletionGatesDto } from './dto/completion-gates.dto';

export interface FormKey5 {
    NFRMNO: number;
    VORGNO: string;
    CYEAR: string;
    CYEAR2: string;
    NRUNNO: number;
}

export interface GateTesterItem {
    empno: string;
    SNAME: string;
    name: string;
    status: string;
    checkedAt: Date | null;
    remark: string | null;
}

export interface GateFormItem {
    NFRMNO: number;
    VORGNO: string;
    CYEAR: string;
    CYEAR2: string;
    NRUNNO: number;
    FORMNO: string;
    VANAME: string;
    DEV_PIC: string;
    DEV_SEQ: number | null;
    CST: string;
    DREQDATE: Date | null;
    VREQNO: string;
    VINPUTER: string;
    VFORMPAGE: string;
    CREATED_AT: Date | null;
    UPDATED_AT: Date | null;
    APPROVED_AT: Date | null;
    // Spec-specific
    SPEC_TITLE?: string;
    DEV_TYPE?: string;
    PROGRAM_ID?: string | null;
    PROGRAM_NAME?: string | null;
    MODULE_ID?: string | null;
    MODULE_NAME?: string | null;
    MODULE_REV?: string | null;
    REVIEWER?: string | null;
    filesCount?: number;
    FILES_COUNT?: number;
    // UAT-specific
    UAT_TITLE?: string;
    TEST_ENV?: string | null;
    UAT_START_DATE?: Date | null;
    UAT_END_DATE?: Date | null;
    testers?: GateTesterItem[];
    testerCount?: number;
    TESTER_COUNT?: number;
    validTesterCount?: number;
    uatSummary?: UatSummary;
    passRate?: number | null;
    resultStatus?: UatSummary['resultStatus'];
    isResultPassed?: boolean;
    needsRedo?: boolean;
    // Release-specific
    RELEASE_TITLE?: string;
    DEVELOPER?: string;
    RELEASER?: string;
    RELEASE_DATE?: Date | null;
    RELEASE_TYPE?: string;
    RELEASE_TYPE_NAME?: string | null;
    DEV_HOURS?: number | null;
    ACTUAL_START_DATE?: Date | null;
    ACTUAL_FINISH_DATE?: Date | null;
}

export interface GateSummary {
    vaname: 'IS-SPEC' | 'IS-UAT' | 'IS-RLS';
    passed: boolean;
    approvedCount: number;
    filesCount?: number;
    testerCount?: number;
    TESTER_COUNT?: number;
    passThreshold?: number;
    latestPassRate?: number | null;
    latestResultStatus?: UatSummary['resultStatus'];
    needsRedo?: boolean;
    forms: GateFormItem[];
}

export interface DeveloperGateSummary {
    DEV_PIC: string;
    DEV_SEQ: number | null;
    DEV_NAME: string;
    DEV_TITLE: string;
    passedCount: number;
    totalCount: number;
    isCompleted: boolean;
    missing: string[];
    gates: {
        spec: GateSummary;
        uat: GateSummary;
        release: GateSummary;
    };
}

function makeFormKey(k: FormKey5): string {
    return `${Number(k.NFRMNO)}|${String(k.VORGNO ?? '').trim()}|${String(k.CYEAR ?? '').trim()}|${String(k.CYEAR2 ?? '').trim()}|${Number(k.NRUNNO)}`;
}

function formatGateFormNo(
    row: { CYEAR2?: string; NRUNNO?: number; form?: FORM | null },
    fallbackVaname: string,
): string {
    const vaname = row.form?.formmst?.VANAME || fallbackVaname;
    const cyear2 = String(row.CYEAR2 ?? '').trim();
    const yy = cyear2.length >= 2 ? cyear2.slice(-2) : cyear2;
    const runno = String(row.NRUNNO ?? '').padStart(6, '0');
    return `${vaname}${yy}-${runno}`;
}

function extractBaseFormFields(
    row: {
        NFRMNO: number;
        VORGNO: string;
        CYEAR: string;
        CYEAR2: string;
        NRUNNO: number;
        DEV_PIC: string;
        DEV_SEQ?: number | null;
        CREATED_AT?: Date | null;
        UPDATED_AT?: Date | null;
        form?: FORM | null;
    },
    fallbackVaname: 'IS-SPEC' | 'IS-UAT' | 'IS-RLS',
): GateFormItem {
    const cst = String(row.form?.CST ?? '').trim();
    const vaname = row.form?.formmst?.VANAME || fallbackVaname;
    return {
        NFRMNO: Number(row.NFRMNO),
        VORGNO: String(row.VORGNO ?? '').trim(),
        CYEAR: String(row.CYEAR ?? '').trim(),
        CYEAR2: String(row.CYEAR2 ?? '').trim(),
        NRUNNO: Number(row.NRUNNO),
        FORMNO: formatGateFormNo(row, fallbackVaname),
        VANAME: vaname,
        DEV_PIC: String(row.DEV_PIC ?? '').trim(),
        DEV_SEQ: row.DEV_SEQ ?? null,
        CST: cst,
        DREQDATE: row.form?.DREQDATE ?? null,
        VREQNO: String(row.form?.VREQNO ?? '').trim(),
        VINPUTER: String(row.form?.VINPUTER ?? '').trim(),
        VFORMPAGE: String(row.form?.VFORMPAGE || row.form?.formmst?.VFORMPAGE || '').trim(),
        CREATED_AT: row.CREATED_AT ?? null,
        UPDATED_AT: row.UPDATED_AT ?? null,
        APPROVED_AT: cst === '2' ? (row.UPDATED_AT ?? row.form?.DREQDATE ?? null) : null,
    };
}

function evaluateSpecGate(forms: GateFormItem[]): GateSummary {
    const approvedForms = forms.filter((f) => f.CST === '2');
    const filesCount = forms.reduce((sum, f) => sum + (Number(f.filesCount) || 0), 0);
    return {
        vaname: 'IS-SPEC',
        passed: approvedForms.length > 0,
        approvedCount: approvedForms.length,
        filesCount,
        forms,
    };
}

function evaluateUatGate(forms: GateFormItem[]): GateSummary {
    const approvedForms = forms.filter((f) => f.CST === '2');
    const uniqueTesters = new Set<string>();
    for (const f of forms) {
        for (const t of f.testers || []) {
            if (t.empno) uniqueTesters.add(t.empno);
        }
    }
    const testerCount = uniqueTesters.size;
    // UAT Gate passes only when an approved IS-UAT has >= 1 tester AND combined checksheet summary >= 80%
    const passed = approvedForms.some(
        (f) =>
            (f.testerCount ?? 0) >= 1 &&
            (f.isResultPassed !== undefined ? f.isResultPassed : (f.validTesterCount ?? 0) >= 1),
    );
    const latest = forms[0] || null;
    const needsRedo = !passed && Boolean(latest?.needsRedo);
    return {
        vaname: 'IS-UAT',
        passed,
        approvedCount: approvedForms.length,
        testerCount,
        TESTER_COUNT: testerCount,
        passThreshold: UAT_PASS_THRESHOLD_PCT,
        latestPassRate: latest?.passRate ?? null,
        latestResultStatus: latest?.resultStatus ?? 'PENDING',
        needsRedo,
        forms,
    };
}

function evaluateReleaseGate(forms: GateFormItem[]): GateSummary {
    const approvedForms = forms.filter((f) => f.CST === '2');
    return {
        vaname: 'IS-RLS',
        passed: approvedForms.length > 0,
        approvedCount: approvedForms.length,
        forms,
    };
}

@Injectable()
export class IsDevGatesService {
    private readonly logger = new Logger(IsDevGatesService.name);

    constructor(
        @InjectRepository(ISDEV_DEVELOPER, 'mitsuConnection')
        private readonly devRepo: Repository<ISDEV_DEVELOPER>,
        @InjectRepository(ISSPEC_REQUEST, 'mitsuConnection')
        private readonly specRepo: Repository<ISSPEC_REQUEST>,
        @InjectRepository(ISUAT_REQUEST, 'mitsuConnection')
        private readonly uatRepo: Repository<ISUAT_REQUEST>,
        @InjectRepository(ISUAT_CHECKSHEET, 'mitsuConnection')
        private readonly uatChecksheetRepo: Repository<ISUAT_CHECKSHEET>,
        @InjectRepository(ISUAT_CHECKSHEET_RESULT, 'mitsuConnection')
        private readonly uatChecksheetResultRepo: Repository<ISUAT_CHECKSHEET_RESULT>,
        @InjectRepository(ISRLS_REQUEST, 'mitsuConnection')
        private readonly rlsRepo: Repository<ISRLS_REQUEST>,
        @InjectRepository(IS_FILE, 'mitsuConnection')
        private readonly fileRepo: Repository<IS_FILE>,
    ) {}

    private resolveForm1Key(dto: CompletionGatesDto): FormKey5 {
        const nfrmno = dto.REF_NFRMNO ?? dto.NFRMNO;
        const vorgno = String(dto.REF_VORGNO ?? dto.VORGNO ?? '').trim();
        const cyear = String(dto.REF_CYEAR ?? dto.CYEAR ?? '').trim();
        const cyear2 = String(dto.REF_CYEAR2 ?? dto.CYEAR2 ?? '').trim();
        const nrunno = dto.REF_NRUNNO ?? dto.NRUNNO;

        if (
            nfrmno === undefined ||
            nfrmno === null ||
            !Number.isFinite(Number(nfrmno)) ||
            !vorgno ||
            !cyear ||
            !cyear2 ||
            nrunno === undefined ||
            nrunno === null ||
            !Number.isFinite(Number(nrunno))
        ) {
            throw new BadRequestException(
                'FORM-1 key is required (REF_NFRMNO/NFRMNO, REF_VORGNO/VORGNO, REF_CYEAR/CYEAR, REF_CYEAR2/CYEAR2, REF_NRUNNO/NRUNNO)',
            );
        }

        return {
            NFRMNO: Number(nfrmno),
            VORGNO: vorgno,
            CYEAR: cyear,
            CYEAR2: cyear2,
            NRUNNO: Number(nrunno),
        };
    }

    private isMissingTableError(error: unknown): boolean {
        if (!error || typeof error !== 'object') return false;
        const err = error as {
            message?: string;
            driverError?: { errorNum?: number; errno?: number; code?: string };
        };
        const msg = String(err.message ?? '');
        return (
            err.driverError?.errorNum === 942 ||
            err.driverError?.errno === 1146 ||
            err.driverError?.code === 'ER_NO_SUCH_TABLE' ||
            msg.includes('ORA-00942') ||
            msg.includes('ER_NO_SUCH_TABLE')
        );
    }

    private async safeGateQuery<T>(tableName: string, run: () => Promise<T[]>): Promise<T[]> {
        try {
            return await run();
        } catch (error) {
            if (this.isMissingTableError(error)) {
                this.logger.warn(
                    `Completion gate table "${tableName}" does not exist or is not accessible; returning empty gate rows.`,
                );
                return [];
            }
            throw error;
        }
    }

    private async countSpecFiles(specRows: ISSPEC_REQUEST[]): Promise<Map<string, number>> {
        const counts = new Map<string, number>();
        if (specRows.length === 0) return counts;

        const keySet = new Set(specRows.map((s) => makeFormKey(s)));
        const nfrmnos = Array.from(new Set(specRows.map((s) => Number(s.NFRMNO))));
        const nrunnos = Array.from(new Set(specRows.map((s) => Number(s.NRUNNO))));

        const files = await this.fileRepo
            .createQueryBuilder('file')
            .where('file.NFRMNO IN (:...nfrmnos)', { nfrmnos })
            .andWhere('file.NRUNNO IN (:...nrunnos)', { nrunnos })
            .getMany();

        for (const f of files) {
            const k = makeFormKey(f);
            if (keySet.has(k)) {
                counts.set(k, (counts.get(k) || 0) + 1);
            }
        }
        return counts;
    }

    async getCompletionGates(dto: CompletionGatesDto) {
        const form1Key = this.resolveForm1Key(dto);
        const filterDevPic = String(dto.DEV_PIC ?? '').trim();

        const refWhere = {
            REF_NFRMNO: form1Key.NFRMNO,
            REF_VORGNO: form1Key.VORGNO,
            REF_CYEAR: form1Key.CYEAR,
            REF_CYEAR2: form1Key.CYEAR2,
            REF_NRUNNO: form1Key.NRUNNO,
        };

        const devQb = this.devRepo
            .createQueryBuilder('dev')
            .leftJoinAndSelect('dev.info', 'info')
            .where('dev.NFRMNO = :NFRMNO', { NFRMNO: form1Key.NFRMNO })
            .andWhere('dev.VORGNO = :VORGNO', { VORGNO: form1Key.VORGNO })
            .andWhere('dev.CYEAR = :CYEAR', { CYEAR: form1Key.CYEAR })
            .andWhere('dev.CYEAR2 = :CYEAR2', { CYEAR2: form1Key.CYEAR2 })
            .andWhere('dev.NRUNNO = :NRUNNO', { NRUNNO: form1Key.NRUNNO })
            .orderBy('dev.DEV_SEQ', 'ASC');

        const specQb = this.specRepo
            .createQueryBuilder('spec')
            .leftJoinAndSelect('spec.form', 'form')
            .leftJoinAndSelect('form.formmst', 'formmst')
            .where('spec.REF_NFRMNO = :REF_NFRMNO', refWhere)
            .andWhere('spec.REF_VORGNO = :REF_VORGNO', refWhere)
            .andWhere('spec.REF_CYEAR = :REF_CYEAR', refWhere)
            .andWhere('spec.REF_CYEAR2 = :REF_CYEAR2', refWhere)
            .andWhere('spec.REF_NRUNNO = :REF_NRUNNO', refWhere)
            .orderBy('spec.NRUNNO', 'DESC');

        const uatQb = this.uatRepo
            .createQueryBuilder('uat')
            .leftJoinAndSelect('uat.form', 'form')
            .leftJoinAndSelect('form.formmst', 'formmst')
            .leftJoinAndSelect('uat.testers', 'testers')
            .leftJoinAndSelect('testers.testerInfo', 'testerInfo')
            .where('uat.REF_NFRMNO = :REF_NFRMNO', refWhere)
            .andWhere('uat.REF_VORGNO = :REF_VORGNO', refWhere)
            .andWhere('uat.REF_CYEAR = :REF_CYEAR', refWhere)
            .andWhere('uat.REF_CYEAR2 = :REF_CYEAR2', refWhere)
            .andWhere('uat.REF_NRUNNO = :REF_NRUNNO', refWhere)
            .orderBy('uat.NRUNNO', 'DESC');

        const rlsQb = this.rlsRepo
            .createQueryBuilder('rls')
            .leftJoinAndSelect('rls.form', 'form')
            .leftJoinAndSelect('form.formmst', 'formmst')
            .where('rls.REF_NFRMNO = :REF_NFRMNO', refWhere)
            .andWhere('rls.REF_VORGNO = :REF_VORGNO', refWhere)
            .andWhere('rls.REF_CYEAR = :REF_CYEAR', refWhere)
            .andWhere('rls.REF_CYEAR2 = :REF_CYEAR2', refWhere)
            .andWhere('rls.REF_NRUNNO = :REF_NRUNNO', refWhere)
            .orderBy('rls.NRUNNO', 'DESC');

        if (filterDevPic) {
            devQb.andWhere('dev.DEV_PIC = :DEV_PIC', { DEV_PIC: filterDevPic });
            specQb.andWhere('spec.DEV_PIC = :DEV_PIC', { DEV_PIC: filterDevPic });
            uatQb.andWhere('uat.DEV_PIC = :DEV_PIC', { DEV_PIC: filterDevPic });
            rlsQb.andWhere('rls.DEV_PIC = :DEV_PIC', { DEV_PIC: filterDevPic });
        }

        const [devRows, specRows, uatRows, rlsRows] = await Promise.all([
            devQb.getMany(),
            this.safeGateQuery('WEBFORM.ISSPEC_REQUEST', () => specQb.getMany()),
            this.safeGateQuery('WEBFORM.ISUAT_REQUEST', () => uatQb.getMany()),
            this.safeGateQuery('WEBFORM.ISRLS_REQUEST', () => rlsQb.getMany()),
        ]);

        const specFileCounts = await this.countSpecFiles(specRows);
        const uatFormKeys = uatRows.map((r) => ({
            NFRMNO: r.NFRMNO,
            VORGNO: r.VORGNO,
            CYEAR: r.CYEAR,
            CYEAR2: r.CYEAR2,
            NRUNNO: r.NRUNNO,
        }));
        const [uatChecksheets, uatChecksheetResults] =
            uatFormKeys.length > 0
                ? await Promise.all([
                      this.safeGateQuery('WEBFORM.ISUAT_CHECKSHEET', () =>
                          fetchByFormKeys(this.uatChecksheetRepo, uatFormKeys),
                      ),
                      this.safeGateQuery('WEBFORM.ISUAT_CHECKSHEET_RESULT', () =>
                          fetchByFormKeys(this.uatChecksheetResultRepo, uatFormKeys),
                      ),
                  ])
                : [[], []];
        const checksheetsByUatKey = groupByFormKey(uatChecksheets);
        const resultsByUatKey = groupByFormKey(uatChecksheetResults);

        const specForms: GateFormItem[] = specRows.map((row) => {
            const filesCount = specFileCounts.get(makeFormKey(row)) || 0;
            return {
                ...extractBaseFormFields(row, 'IS-SPEC'),
                SPEC_TITLE: row.SPEC_TITLE,
                DEV_TYPE: row.DEV_TYPE,
                PROGRAM_ID: row.PROGRAM_ID ?? null,
                PROGRAM_NAME: row.PROGRAM_NAME ?? null,
                MODULE_ID: row.MODULE_ID ?? null,
                MODULE_NAME: row.MODULE_NAME ?? null,
                MODULE_REV: row.MODULE_REV ?? null,
                REVIEWER: row.REVIEWER ?? null,
                filesCount,
                FILES_COUNT: filesCount,
            };
        });

        const uatForms: GateFormItem[] = uatRows.map((row) => {
            const base = extractBaseFormFields(row, 'IS-UAT');
            const key = makeFormKey(row);
            const testers: GateTesterItem[] = (row.testers || []).map((t) => {
                const empno = String(t.TESTER_EMPNO ?? '').trim();
                const sname = String(t.testerInfo?.SNAME ?? empno).trim();
                return {
                    empno,
                    SNAME: sname,
                    name: sname,
                    status: String(t.TEST_STATUS ?? 'PENDING').trim().toUpperCase(),
                    checkedAt: t.CHECKED_AT ?? null,
                    remark: t.REMARK ?? null,
                };
            });
            const validTesterCount = testers.filter((t) => t.status !== 'FAIL').length;
            const uatSummary = computeUatSummary({
                cst: base.CST,
                testers,
                checksheets: checksheetsByUatKey.get(key) ?? [],
                checksheetResults: resultsByUatKey.get(key) ?? [],
            });
            return {
                ...base,
                UAT_TITLE: row.UAT_TITLE,
                TEST_ENV: row.TEST_ENV ?? null,
                UAT_START_DATE: row.UAT_START_DATE ?? null,
                UAT_END_DATE: row.UAT_END_DATE ?? null,
                testers,
                testerCount: testers.length,
                TESTER_COUNT: testers.length,
                validTesterCount,
                uatSummary,
                passRate: uatSummary.passRate,
                resultStatus: uatSummary.resultStatus,
                isResultPassed: uatSummary.isPassed,
                needsRedo: uatSummary.needsRedo,
            };
        });

        const rlsForms: GateFormItem[] = rlsRows.map((row) => ({
            ...extractBaseFormFields(row, 'IS-RLS'),
            RELEASE_TITLE: row.RELEASE_TITLE,
            DEVELOPER: String(row.DEVELOPER ?? '').trim(),
            RELEASER: String(row.RELEASER ?? '').trim(),
            RELEASE_DATE: row.RELEASE_DATE ?? null,
            RELEASE_TYPE: String(row.RELEASE_TYPE ?? '1').trim(),
            RELEASE_TYPE_NAME: row.RELEASE_TYPE_NAME ?? null,
            DEV_HOURS: row.DEV_HOURS !== null && row.DEV_HOURS !== undefined ? Number(row.DEV_HOURS) : null,
            ACTUAL_START_DATE: row.ACTUAL_START_DATE ?? null,
            ACTUAL_FINISH_DATE: row.ACTUAL_FINISH_DATE ?? null,
        }));

        // Build ordered developer map: assigned developers first, then any extra DEV_PIC from gate forms
        const devMetaMap = new Map<
            string,
            { DEV_PIC: string; DEV_SEQ: number | null; DEV_NAME: string; DEV_TITLE: string }
        >();

        for (const d of devRows) {
            const pic = String(d.DEV_PIC ?? '').trim();
            if (!pic || devMetaMap.has(pic)) continue;
            devMetaMap.set(pic, {
                DEV_PIC: pic,
                DEV_SEQ: d.DEV_SEQ ?? null,
                DEV_NAME: String(d.info?.SNAME ?? pic).trim(),
                DEV_TITLE: String(d.DEV_TITLE ?? '').trim(),
            });
        }

        for (const form of [...specForms, ...uatForms, ...rlsForms]) {
            const pic = form.DEV_PIC;
            if (!pic || devMetaMap.has(pic)) continue;
            devMetaMap.set(pic, {
                DEV_PIC: pic,
                DEV_SEQ: form.DEV_SEQ ?? null,
                DEV_NAME: pic,
                DEV_TITLE: '',
            });
        }

        const developers: DeveloperGateSummary[] = [];
        const byDev: Record<string, DeveloperGateSummary> = {};
        let completedDevs = 0;
        let passedGatesTotal = 0;

        for (const meta of devMetaMap.values()) {
            const devSpec = evaluateSpecGate(specForms.filter((f) => f.DEV_PIC === meta.DEV_PIC));
            const devUat = evaluateUatGate(uatForms.filter((f) => f.DEV_PIC === meta.DEV_PIC));
            const devRls = evaluateReleaseGate(rlsForms.filter((f) => f.DEV_PIC === meta.DEV_PIC));

            const missing: string[] = [];
            let passedCount = 0;

            if (devSpec.passed) passedCount += 1;
            else missing.push('Specification (IS-SPEC)');

            if (devUat.passed) passedCount += 1;
            else missing.push('UAT Checksheet (IS-UAT)');

            if (devRls.passed) passedCount += 1;
            else missing.push('Release Report (IS-RLS)');

            const isCompleted = passedCount === 3;
            const summary: DeveloperGateSummary = {
                ...meta,
                passedCount,
                totalCount: 3,
                isCompleted,
                missing,
                gates: {
                    spec: devSpec,
                    uat: devUat,
                    release: devRls,
                },
            };

            developers.push(summary);
            byDev[meta.DEV_PIC] = summary;
            if (isCompleted) completedDevs += 1;
            passedGatesTotal += passedCount;
        }

        const totalDevs = developers.length;
        const totalGatesTotal = totalDevs * 3;

        return {
            form1Key,
            totalDevs,
            completedDevs,
            passedGatesTotal,
            totalGatesTotal,
            isCompleted: totalDevs > 0 && completedDevs === totalDevs,
            developers,
            byDev,
            gates: {
                spec: evaluateSpecGate(specForms),
                uat: evaluateUatGate(uatForms),
                release: evaluateReleaseGate(rlsForms),
            },
        };
    }
}
