import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UsersService } from 'src/amec/users/users.service';
import { ISDEV_REQUEST } from 'src/common/Entities/webform/table/ISDEV_REQUEST.entity';
import { ISDEV_STATUS } from 'src/common/Entities/webform/table/ISDEV_STATUS.entity';
import { ISDEV_TYPE } from 'src/common/Entities/webform/table/ISDEV_TYPE.entity';
import { ISDEV_CATEGORY } from 'src/common/Entities/webform/table/ISDEV_CATEGORY.entity';
import { ISFORM2_REQUEST } from 'src/common/Entities/webform/table/ISFORM2_REQUEST.entity';
import { ORGANIZATIONS } from 'src/common/Entities/webform/views/ORGANIZATIONS.entity';
import { ReportIsDevDto } from './dto/report-is-dev.dto';

export type ReportScopeLevel = 'ALL' | 'DIVISION' | 'DEPARTMENT';

export const IS_DEVELOPER_DEPT = '050601';
export const EXECUTIVE_MAX_POS = 11;
export const REPORT_CATEGORIES = [1, 2]; // 1 = IS-FORM1 (Annual), 2 = IS-DEV (Ad-hoc)

export interface ResolvedScope {
    level: ReportScopeLevel;
    empNo: string;
    empName: string;
    posCode: string;
    posName: string;
    divCode: string;
    divName: string;
    deptCode: string;
    deptName: string;
}

export interface ResolvedOrg {
    divCode: string;
    divName: string;
    deptCode: string;
    deptName: string;
    secCode: string;
    secName: string;
}

type StatusBucket = 'pending' | 'inProgress' | 'completed' | 'cancelled';

function classifyIsDevStatus(status?: ISDEV_STATUS | null, statusId?: number | null): StatusBucket {
    const id = Number(status?.STATUS_ID ?? statusId ?? 0);
    const text = `${status?.STATUS_ACTION ?? ''} ${status?.STATUS_DESC ?? ''}`.toLowerCase();

    if (/cancel|reject|abort|close.*cancel|drop|disapprove|not.*approve/.test(text)) {
        return 'cancelled';
    }
    if (/complete|finish|done|closed|deploy|success|approved.*end|go.?live/.test(text)) {
        return 'completed';
    }
    if (/progress|develop|coding|testing|uat|implement|working|assign|plan|design|analys/.test(text)) {
        return 'inProgress';
    }
    if (/draft|new|wait|pending|request|submit|open|review/.test(text) || id <= 1) {
        return 'pending';
    }
    return 'inProgress';
}

function isRowOverdue(req: ISDEV_REQUEST, bucket: StatusBucket, todayIso: string): boolean {
    if (bucket === 'completed' || bucket === 'cancelled') return false;
    if (req.DEV_END_ACTUAL) return false;
    if (!req.DEV_END_PLAN) return false;
    const planDate = new Date(req.DEV_END_PLAN);
    if (Number.isNaN(planDate.getTime())) return false;
    return planDate.toISOString().slice(0, 10) < todayIso;
}

function formatFormNo(req: ISDEV_REQUEST): string {
    const vaname = req.form?.formmst?.VANAME || (Number(req.CATEGORY) === 1 ? 'IS-FORM1' : 'IS-DEV');
    const year2 = String(req.CYEAR2 ?? '').trim();
    const run = String(req.NRUNNO ?? '').padStart(6, '0');
    return `${vaname}${year2}-${run}`;
}

function makeRefKey(k: {
    NFRMNO: number;
    VORGNO: string;
    CYEAR: string;
    CYEAR2: string;
    NRUNNO: number;
}): string {
    return `${Number(k.NFRMNO)}|${String(k.VORGNO ?? '').trim()}|${String(k.CYEAR ?? '').trim()}|${String(k.CYEAR2 ?? '').trim()}|${Number(k.NRUNNO)}`;
}

function formatForm2No(f2: ISFORM2_REQUEST): string {
    const vaname = f2.form?.formmst?.VANAME || 'IS-FORM2';
    const year2 = String(f2.CYEAR2 ?? '').trim();
    const run = String(f2.NRUNNO ?? '').padStart(6, '0');
    return `${vaname}${year2}-${run}`;
}

export type SpecConfirmState =
    | 'CONFIRMED'
    | 'WAIT_IS_SIGN'
    | 'WAIT_USER_SIGN'
    | 'DRAFT_INCOMPLETE'
    | 'NO_FORM2';

const CHECKLIST_FIELDS: Array<{ key: keyof ISFORM2_REQUEST; label: string }> = [
    { key: 'CHK_SCOPE', label: 'Scope' },
    { key: 'CHK_MOCKUP', label: 'Mockup / UI' },
    { key: 'CHK_LOGIC', label: 'Business Logic' },
    { key: 'CHK_DATA_SOURCE', label: 'Data Source' },
    { key: 'CHK_ACCEPTANCE', label: 'Acceptance Criteria' },
];

function evaluateSpecConfirm(
    req: ISDEV_REQUEST,
    form2: ISFORM2_REQUEST | undefined,
    bucket: StatusBucket,
    todayIso: string,
) {
    const isInactive = bucket === 'cancelled' || String(req.form?.CST ?? '').trim() === '3' || String(req.form?.CST ?? '').trim() === '4';
    const isPlanOverdue = (() => {
        if (isInactive || !req.SPEC_CONFIRM_PLAN) return false;
        const plan = new Date(req.SPEC_CONFIRM_PLAN);
        if (Number.isNaN(plan.getTime())) return false;
        return plan.toISOString().slice(0, 10) < todayIso;
    })();

    if (!form2) {
        const confirmedViaForm1 = Boolean(req.SPEC_CONFIRM_ACTUAL);
        const state: SpecConfirmState = confirmedViaForm1 ? 'CONFIRMED' : 'NO_FORM2';
        return {
            hasForm2: false,
            form2Key: null,
            form2No: null,
            status: null,
            state,
            stateLabel: confirmedViaForm1 ? 'Spec Confirmed' : 'No Form 2',
            userCanConfirm: false,
            userConfirmed: confirmedViaForm1,
            isConfirmed: confirmedViaForm1,
            userUnconfirmed: !confirmedViaForm1 && !isInactive,
            specOverdue: !confirmedViaForm1 && isPlanOverdue,
            checklistDone: 0,
            checklistTotal: CHECKLIST_FIELDS.length,
            missingChecklist: CHECKLIST_FIELDS.map((c) => c.label),
            userSignEmpNo: null,
            userSignName: null,
            userSignAt: null,
            isSignEmpNo: null,
            isSignName: null,
            isSignAt: null,
            confirmedDate: req.SPEC_CONFIRM_ACTUAL || null,
            remark: null,
        };
    }

    const missingChecklist = CHECKLIST_FIELDS.filter(
        (c) => String(form2[c.key] ?? '0') !== '1',
    ).map((c) => c.label);
    const checklistDone = CHECKLIST_FIELDS.length - missingChecklist.length;
    const f2Status = Number(form2.STATUS ?? 0);
    const userConfirmed = Boolean(form2.USER_SIGN_EMPNO) || f2Status === 2;
    const isConfirmed = Boolean(form2.IS_SIGN_EMPNO) || f2Status === 2;
    const fullyConfirmed = f2Status === 2 || Boolean(form2.SPEC_CONFIRMED_DATE) || (userConfirmed && isConfirmed);

    let state: SpecConfirmState;
    let stateLabel: string;
    if (fullyConfirmed) {
        state = 'CONFIRMED';
        stateLabel = 'Spec Confirmed';
    } else if (userConfirmed && !isConfirmed) {
        state = 'WAIT_IS_SIGN';
        stateLabel = 'Waiting IS Sign-Off';
    } else if (f2Status === 1 && checklistDone === CHECKLIST_FIELDS.length) {
        state = 'WAIT_USER_SIGN';
        stateLabel = 'Waiting User Sign-Off';
    } else {
        state = 'DRAFT_INCOMPLETE';
        stateLabel =
            checklistDone < CHECKLIST_FIELDS.length
                ? `Draft / Checklist (${checklistDone}/${CHECKLIST_FIELDS.length})`
                : 'Draft / Returned';
    }

    return {
        hasForm2: true,
        form2Key: {
            NFRMNO: form2.NFRMNO,
            VORGNO: form2.VORGNO,
            CYEAR: form2.CYEAR,
            CYEAR2: form2.CYEAR2,
            NRUNNO: form2.NRUNNO,
        },
        form2No: formatForm2No(form2),
        status: f2Status,
        state,
        stateLabel,
        userCanConfirm: !fullyConfirmed && f2Status === 1 && checklistDone === CHECKLIST_FIELDS.length,
        userConfirmed,
        isConfirmed,
        userUnconfirmed: !userConfirmed && !isInactive,
        specOverdue: !fullyConfirmed && isPlanOverdue,
        checklistDone,
        checklistTotal: CHECKLIST_FIELDS.length,
        missingChecklist,
        userSignEmpNo: form2.USER_SIGN_EMPNO || null,
        userSignName: form2.userSignerInfo?.SNAME || null,
        userSignAt: form2.USER_SIGN_AT || null,
        isSignEmpNo: form2.IS_SIGN_EMPNO || null,
        isSignName: form2.isSignerInfo?.SNAME || null,
        isSignAt: form2.IS_SIGN_AT || null,
        confirmedDate: form2.SPEC_CONFIRMED_DATE || req.SPEC_CONFIRM_ACTUAL || null,
        remark: form2.REMARK || null,
    };
}

@Injectable()
export class IsDevReportService {
    constructor(
        @InjectRepository(ISDEV_REQUEST, 'mitsuConnection')
        private readonly reqRepo: Repository<ISDEV_REQUEST>,
        @InjectRepository(ISDEV_STATUS, 'mitsuConnection')
        private readonly statusRepo: Repository<ISDEV_STATUS>,
        @InjectRepository(ISDEV_TYPE, 'mitsuConnection')
        private readonly typeRepo: Repository<ISDEV_TYPE>,
        @InjectRepository(ISDEV_CATEGORY, 'mitsuConnection')
        private readonly categoryRepo: Repository<ISDEV_CATEGORY>,
        @InjectRepository(ISFORM2_REQUEST, 'mitsuConnection')
        private readonly form2Repo: Repository<ISFORM2_REQUEST>,
        @InjectRepository(ORGANIZATIONS, 'mitsuConnection')
        private readonly orgRepo: Repository<ORGANIZATIONS>,
        private readonly usersService: UsersService,
    ) {}

    async resolveUserScope(empNoRaw: string): Promise<ResolvedScope> {
        const empNo = String(empNoRaw ?? '').trim();
        if (!empNo) {
            throw new BadRequestException('EMPNO is required');
        }

        const users = await this.usersService.search({ SEMPNO: empNo });
        const user = Array.isArray(users) ? users[0] : null;
        if (!user) {
            throw new BadRequestException(`Employee ${empNo} not found`);
        }

        const deptCode = String(user.SDEPCODE ?? '').trim();
        const divCode = String(user.SDIVCODE ?? '').trim();
        const posCodeStr = String(user.SPOSCODE ?? '').trim();
        const posNum = Number(posCodeStr);

        let level: ReportScopeLevel = 'DEPARTMENT';
        if (deptCode === IS_DEVELOPER_DEPT) {
            level = 'ALL';
        } else if (Number.isFinite(posNum) && posNum > 0 && posNum <= EXECUTIVE_MAX_POS) {
            level = 'DIVISION';
        }

        return {
            level,
            empNo: String(user.SEMPNO ?? empNo).trim(),
            empName: String(user.SNAME ?? '').trim(),
            posCode: posCodeStr,
            posName: String(user.SPOSNAME ?? user.SPOSITION ?? '').trim(),
            divCode,
            divName: String(user.SDIV ?? '').trim(),
            deptCode,
            deptName: String(user.SDEPT ?? '').trim(),
        };
    }

    private buildOrgLookup(orgs: ORGANIZATIONS[]) {
        const bySec = new Map<string, ResolvedOrg>();
        const byDept = new Map<string, ResolvedOrg>();
        const byDiv = new Map<string, ResolvedOrg>();

        for (const o of orgs) {
            const divCode = String(o.SDIVCODE ?? '').trim();
            const divName = String(o.SDIV ?? o.SDIVISION ?? '').trim();
            const deptCode = String(o.SDEPCODE ?? '').trim();
            const deptName = String(o.SDEPT ?? o.SDEPARTMENT ?? '').trim();
            const secCode = String(o.SSECCODE ?? '').trim();
            const secName = String(o.SSEC ?? o.SSECTION ?? '').trim();

            if (secCode && secCode !== '00' && !bySec.has(secCode)) {
                bySec.set(secCode, { divCode, divName, deptCode, deptName, secCode, secName });
            }
            if (deptCode && deptCode !== '00' && !byDept.has(deptCode)) {
                byDept.set(deptCode, { divCode, divName, deptCode, deptName, secCode: '', secName: '' });
            }
            if (divCode && divCode !== '00' && !byDiv.has(divCode)) {
                byDiv.set(divCode, { divCode, divName, deptCode: '', deptName: '', secCode: '', secName: '' });
            }
        }
        return { bySec, byDept, byDiv };
    }

    private resolveRequestOrg(
        req: ISDEV_REQUEST,
        lookup: ReturnType<IsDevReportService['buildOrgLookup']>,
    ): ResolvedOrg {
        const reqOrg = String(req.REQ_ORG ?? '').trim();
        if (reqOrg && reqOrg !== '00') {
            const hit =
                lookup.bySec.get(reqOrg) ||
                lookup.byDept.get(reqOrg) ||
                lookup.byDiv.get(reqOrg);
            if (hit) return hit;
        }

        const u = req.requester;
        return {
            divCode: String(u?.SDIVCODE ?? '').trim(),
            divName: String(u?.SDIV ?? '').trim(),
            deptCode: String(u?.SDEPCODE ?? '').trim(),
            deptName: String(u?.SDEPT ?? '').trim(),
            secCode: String(u?.SSECCODE ?? '').trim(),
            secName: String(u?.SSEC ?? '').trim(),
        };
    }

    private computeRoi(req: ISDEV_REQUEST) {
        const manhours = Array.isArray(req.manhours) ? req.manhours : [];
        let laborHoursSaved = 0;
        let laborSavingBaht = 0;
        for (const mh of manhours) {
            const diff = (Number(mh.HOURS_PRESENT) || 0) - (Number(mh.HOURS_AFTER) || 0);
            const cost = Number(mh.COST) || 0;
            laborHoursSaved += diff;
            laborSavingBaht += diff * cost;
        }

        const benefits = Array.isArray(req.benefits) ? req.benefits : [];
        let benefitSavingKBaht = 0;
        for (const bf of benefits) {
            benefitSavingKBaht += (Number(bf.BENEFIT_CURRENT) || 0) - (Number(bf.BENEFIT_AFTER) || 0);
        }

        const investments = Array.isArray(req.investments) ? req.investments : [];
        let investmentBaht = 0;
        for (const inv of investments) {
            investmentBaht += (Number(inv.QTY) || 0) * (Number(inv.PRICE) || 0);
        }

        const totalSavingKBaht = benefitSavingKBaht + laborSavingBaht / 1000;
        const investmentKBaht = investmentBaht / 1000;
        const netBenefitKBaht = totalSavingKBaht - investmentKBaht;

        return {
            laborHoursSaved: Number(laborHoursSaved.toFixed(2)),
            laborSavingBaht: Number(laborSavingBaht.toFixed(2)),
            benefitSavingKBaht: Number(benefitSavingKBaht.toFixed(2)),
            totalSavingKBaht: Number(totalSavingKBaht.toFixed(2)),
            investmentBaht: Number(investmentBaht.toFixed(2)),
            investmentKBaht: Number(investmentKBaht.toFixed(2)),
            netBenefitKBaht: Number(netBenefitKBaht.toFixed(2)),
        };
    }

    async getReport(dto: ReportIsDevDto) {
        const scope = await this.resolveUserScope(dto.EMPNO);

        const [rawRequests, statuses, types, categories, orgs, rawForm2List] = await Promise.all([
            this.reqRepo
                .createQueryBuilder('req')
                .leftJoinAndSelect('req.category', 'category')
                .leftJoinAndSelect('req.type', 'type')
                .leftJoinAndSelect('req.objective', 'objective')
                .leftJoinAndSelect('req.status', 'status')
                .leftJoinAndSelect('req.requester', 'requester')
                .leftJoinAndSelect('req.form', 'form')
                .leftJoinAndSelect('form.formmst', 'formmst')
                .leftJoinAndSelect('req.developers', 'developers')
                .leftJoinAndSelect('developers.info', 'devInfo')
                .leftJoinAndSelect('req.benefits', 'benefits')
                .leftJoinAndSelect('req.manhours', 'manhours')
                .leftJoinAndSelect('req.investments', 'investments')
                .where('req.CATEGORY IN (:...cats)', { cats: REPORT_CATEGORIES })
                .orderBy('req.REQ_DATE', 'DESC')
                .addOrderBy('req.NRUNNO', 'DESC')
                .getMany(),
            this.statusRepo.find({ order: { STATUS_ID: 'ASC' } }),
            this.typeRepo.find({ order: { TYPE_ID: 'ASC' } }),
            this.categoryRepo.find({ order: { CATEGORY_ID: 'ASC' } }),
            this.orgRepo.find(),
            this.form2Repo
                .createQueryBuilder('f2')
                .leftJoinAndSelect('f2.form', 'form')
                .leftJoinAndSelect('form.formmst', 'formmst')
                .leftJoinAndSelect('f2.userSignerInfo', 'userSignerInfo')
                .leftJoinAndSelect('f2.isSignerInfo', 'isSignerInfo')
                .orderBy('f2.NRUNNO', 'DESC')
                .getMany(),
        ]);

        // Map latest active Form 2 per parent ISDEV_REQUEST key
        const form2Map = new Map<string, ISFORM2_REQUEST>();
        for (const f2 of rawForm2List) {
            const key = makeRefKey({
                NFRMNO: f2.REF_NFRMNO,
                VORGNO: f2.REF_VORGNO,
                CYEAR: f2.REF_CYEAR,
                CYEAR2: f2.REF_CYEAR2,
                NRUNNO: f2.REF_NRUNNO,
            });
            const existing = form2Map.get(key);
            if (!existing) {
                form2Map.set(key, f2);
            } else if (String(existing.form?.CST ?? '') === '3' && String(f2.form?.CST ?? '') !== '3') {
                form2Map.set(key, f2);
            }
        }

        const orgLookup = this.buildOrgLookup(orgs);
        const todayIso = new Date().toISOString().slice(0, 10);

        // 1. Attach resolved org & Form 2 spec confirmation, then enforce server-side scope
        const scopedItems = rawRequests
            .map((req) => {
                const org = this.resolveRequestOrg(req, orgLookup);
                const bucket = classifyIsDevStatus(req.status, req.STATUS);
                const form2 = form2Map.get(makeRefKey(req));
                const specConfirm = evaluateSpecConfirm(req, form2, bucket, todayIso);
                return { req, org, bucket, specConfirm };
            })
            .filter(({ org }) => {
                if (scope.level === 'ALL') return true;
                if (scope.level === 'DIVISION') {
                    return org.divCode !== '' && org.divCode === scope.divCode;
                }
                return org.deptCode !== '' && org.deptCode === scope.deptCode;
            });

        // 2. Build filter options from the user's allowed (scoped) dataset
        const divMap = new Map<string, string>();
        const deptMap = new Map<string, { code: string; name: string; divCode: string }>();
        const devMap = new Map<string, string>();
        const yearSet = new Set<number>();

        for (const { req, org } of scopedItems) {
            if (org.divCode) divMap.set(org.divCode, org.divName || org.divCode);
            if (org.deptCode) {
                deptMap.set(org.deptCode, {
                    code: org.deptCode,
                    name: org.deptName || org.deptCode,
                    divCode: org.divCode,
                });
            }
            if (req.PLANYEAR) yearSet.add(Number(req.PLANYEAR));
            for (const d of req.developers || []) {
                const pic = String(d.DEV_PIC ?? '').trim();
                if (pic) {
                    const name = String(d.info?.SNAME ?? pic).trim();
                    devMap.set(pic, `${pic} - ${name}`);
                }
            }
        }

        // 3. Apply user filters (respecting scope boundaries)
        const keyword = String(dto.KEYWORD ?? '').trim().toLowerCase();
        const specFilter = String(dto.SPEC_STATUS ?? '').trim().toUpperCase();
        const filtered = scopedItems.filter(({ req, org, specConfirm }) => {
            if (dto.PLANYEAR && Number(req.PLANYEAR) !== Number(dto.PLANYEAR)) return false;

            if (dto.CATEGORY?.length && !dto.CATEGORY.includes(Number(req.CATEGORY))) return false;

            if (dto.JOBTYPE?.length && !dto.JOBTYPE.includes(Number(req.JOBTYPE))) return false;

            if (dto.STATUS?.length && !dto.STATUS.includes(Number(req.STATUS))) return false;

            if (dto.CST?.length) {
                const cst = String(req.form?.CST ?? '').trim();
                if (!dto.CST.includes(cst)) return false;
            }

            if (scope.level === 'ALL' && dto.SDIVCODE && org.divCode !== dto.SDIVCODE.trim()) {
                return false;
            }

            if (
                (scope.level === 'ALL' || scope.level === 'DIVISION') &&
                dto.SDEPCODE &&
                org.deptCode !== dto.SDEPCODE.trim()
            ) {
                return false;
            }

            if (dto.DEV_PIC) {
                const targetDev = dto.DEV_PIC.trim();
                const hasDev = (req.developers || []).some(
                    (d) => String(d.DEV_PIC ?? '').trim() === targetDev,
                );
                if (!hasDev) return false;
            }

            if (dto.DATE_FROM || dto.DATE_TO) {
                const rawDate = req.REQ_DATE || req.form?.DREQDATE;
                if (!rawDate) return false;
                const iso = new Date(rawDate).toISOString().slice(0, 10);
                if (dto.DATE_FROM && iso < dto.DATE_FROM) return false;
                if (dto.DATE_TO && iso > dto.DATE_TO) return false;
            }

            if (specFilter && specFilter !== 'ALL') {
                if (specFilter === 'USER_UNCONFIRMED' && !specConfirm.userUnconfirmed) return false;
                if (specFilter === 'SPEC_OVERDUE' && !specConfirm.specOverdue) return false;
                if (
                    specFilter !== 'USER_UNCONFIRMED' &&
                    specFilter !== 'SPEC_OVERDUE' &&
                    specConfirm.state !== specFilter
                ) {
                    return false;
                }
            }

            if (keyword) {
                const haystack = [
                    formatFormNo(req),
                    specConfirm.form2No,
                    req.SYSTEMNAME,
                    req.TITLE,
                    req.REQ_PIC,
                    req.requester?.SNAME,
                    org.deptName,
                    org.divName,
                ]
                    .filter(Boolean)
                    .join(' ')
                    .toLowerCase();
                if (!haystack.includes(keyword)) return false;
            }

            return true;
        });

        // 4. Transform rows & aggregate KPI + Department summary
        const statusCountMap = new Map<number, number>();
        const deptSummaryMap = new Map<
            string,
            {
                divCode: string;
                divName: string;
                deptCode: string;
                deptName: string;
                total: number;
                form1: number;
                isDev: number;
                pending: number;
                inProgress: number;
                completed: number;
                cancelled: number;
                overdue: number;
                specUnconfirmed: number;
                specOverdue: number;
                planHours: number;
                actualHours: number;
                laborHoursSaved: number;
                totalSavingKBaht: number;
                investmentKBaht: number;
                netBenefitKBaht: number;
            }
        >();

        const kpi = {
            total: 0,
            form1: 0,
            isDev: 0,
            pending: 0,
            inProgress: 0,
            completed: 0,
            cancelled: 0,
            overdue: 0,
            specUnconfirmed: 0,
            specOverdue: 0,
        };

        const rows = filtered.map(({ req, org, bucket, specConfirm }) => {
            const overdue = isRowOverdue(req, bucket, todayIso);
            const roi = this.computeRoi(req);
            const isForm1 = Number(req.CATEGORY) === 1;

            const devs = (req.developers || []).map((d) => ({
                seq: d.DEV_SEQ,
                empNo: String(d.DEV_PIC ?? '').trim(),
                name: String(d.info?.SNAME ?? d.DEV_PIC ?? '').trim(),
                title: d.DEV_TITLE ?? '',
                planHours: Number(d.DEV_PLANTIME) || 0,
                actualHours: Number(d.DEV_ACTUALTIME) || 0,
                planStart: d.DEV_PLANSTART,
                planEnd: d.DEV_PLANEND,
                actualStart: d.DEV_ACTUALSTART,
                actualEnd: d.DEV_ACTUALEND,
            }));

            const devPlanHours = devs.reduce((s, d) => s + d.planHours, 0);
            const devActualHours = devs.reduce((s, d) => s + d.actualHours, 0);

            kpi.total += 1;
            if (isForm1) kpi.form1 += 1;
            else kpi.isDev += 1;
            kpi[bucket] += 1;
            if (overdue) kpi.overdue += 1;
            if (specConfirm.userUnconfirmed) kpi.specUnconfirmed += 1;
            if (specConfirm.specOverdue) kpi.specOverdue += 1;

            const stId = Number(req.STATUS ?? 0);
            statusCountMap.set(stId, (statusCountMap.get(stId) || 0) + 1);

            const dKey = org.deptCode || 'UNKNOWN';
            if (!deptSummaryMap.has(dKey)) {
                deptSummaryMap.set(dKey, {
                    divCode: org.divCode,
                    divName: org.divName || '-',
                    deptCode: org.deptCode || '-',
                    deptName: org.deptName || 'Unassigned',
                    total: 0,
                    form1: 0,
                    isDev: 0,
                    pending: 0,
                    inProgress: 0,
                    completed: 0,
                    cancelled: 0,
                    overdue: 0,
                    specUnconfirmed: 0,
                    specOverdue: 0,
                    planHours: 0,
                    actualHours: 0,
                    laborHoursSaved: 0,
                    totalSavingKBaht: 0,
                    investmentKBaht: 0,
                    netBenefitKBaht: 0,
                });
            }
            const ds = deptSummaryMap.get(dKey)!;
            ds.total += 1;
            if (isForm1) ds.form1 += 1;
            else ds.isDev += 1;
            ds[bucket] += 1;
            if (overdue) ds.overdue += 1;
            if (specConfirm.userUnconfirmed) ds.specUnconfirmed += 1;
            if (specConfirm.specOverdue) ds.specOverdue += 1;
            ds.planHours = Number((ds.planHours + devPlanHours).toFixed(2));
            ds.actualHours = Number((ds.actualHours + devActualHours).toFixed(2));
            ds.laborHoursSaved = Number((ds.laborHoursSaved + roi.laborHoursSaved).toFixed(2));
            ds.totalSavingKBaht = Number((ds.totalSavingKBaht + roi.totalSavingKBaht).toFixed(2));
            ds.investmentKBaht = Number((ds.investmentKBaht + roi.investmentKBaht).toFixed(2));
            ds.netBenefitKBaht = Number((ds.netBenefitKBaht + roi.netBenefitKBaht).toFixed(2));

            return {
                NFRMNO: req.NFRMNO,
                VORGNO: req.VORGNO,
                CYEAR: req.CYEAR,
                CYEAR2: req.CYEAR2,
                NRUNNO: req.NRUNNO,
                FORM_NO: formatFormNo(req),
                FORM_VANAME: req.form?.formmst?.VANAME || (isForm1 ? 'IS-FORM1' : 'IS-DEV'),
                CATEGORY: req.CATEGORY,
                CATEGORY_NAME: req.category?.CATEGORY_NAME || (isForm1 ? 'Annual Development Plan' : 'Workflow Request'),
                JOBTYPE: req.JOBTYPE,
                JOBTYPE_DESC: req.type?.TYPE_DESC || '',
                OBJECTIVE: req.OBJECTIVE,
                OBJECTIVE_DESC: req.objective?.OBJ_NAME || req.OBJECTIVE_OTHER || '',
                STATUS: req.STATUS,
                STATUS_ACTION: req.status?.STATUS_ACTION || '',
                STATUS_DESC: req.status?.STATUS_DESC || '',
                STATUS_CLASS: req.status?.STATUS_CLASS || '',
                STATUS_BUCKET: bucket,
                CST: String(req.form?.CST ?? '').trim(),
                IS_OVERDUE: overdue,
                PLANYEAR: req.PLANYEAR,
                SYSTEMNAME: req.SYSTEMNAME || '',
                TITLE: req.TITLE || '',
                PURPOSE: req.PURPOSE || '',
                REQ_DATE: req.REQ_DATE || req.form?.DREQDATE || null,
                REQ_PIC: req.REQ_PIC || req.form?.VREQNO || '',
                REQ_NAME: req.requester?.SNAME || '',
                ORG: org,
                SPEC_CONFIRM_PLAN: req.SPEC_CONFIRM_PLAN,
                SPEC_CONFIRM_ACTUAL: req.SPEC_CONFIRM_ACTUAL,
                DEV_START_PLAN: req.DEV_START_PLAN,
                DEV_END_PLAN: req.DEV_END_PLAN,
                DEV_START_ACTUAL: req.DEV_START_ACTUAL,
                DEV_END_ACTUAL: req.DEV_END_ACTUAL,
                IS_ITGC: req.IS_ITGC,
                DEVELOPERS: devs,
                DEV_PLAN_HOURS: Number(devPlanHours.toFixed(2)),
                DEV_ACTUAL_HOURS: Number(devActualHours.toFixed(2)),
                SPEC_CONFIRM: specConfirm,
                ROI: roi,
            };
        });

        const byStatus = statuses.map((st) => ({
            STATUS_ID: st.STATUS_ID,
            STATUS_ACTION: st.STATUS_ACTION,
            STATUS_DESC: st.STATUS_DESC,
            STATUS_CLASS: st.STATUS_CLASS,
            BUCKET: classifyIsDevStatus(st, st.STATUS_ID),
            COUNT: statusCountMap.get(Number(st.STATUS_ID)) || 0,
        }));

        const byDepartment = Array.from(deptSummaryMap.values()).sort((a, b) => b.total - a.total);

        return {
            scope,
            kpi,
            byStatus,
            byDepartment,
            rows,
            filterOptions: {
                divisions: Array.from(divMap.entries())
                    .map(([code, name]) => ({ code, name }))
                    .sort((a, b) => a.name.localeCompare(b.name)),
                departments: Array.from(deptMap.values()).sort((a, b) =>
                    a.name.localeCompare(b.name),
                ),
                developers: Array.from(devMap.entries())
                    .map(([code, name]) => ({ code, name }))
                    .sort((a, b) => a.name.localeCompare(b.name)),
                statuses,
                types,
                categories: categories.filter((c) => REPORT_CATEGORIES.includes(Number(c.CATEGORY_ID))),
                planYears: Array.from(yearSet).sort((a, b) => b - a),
            },
        };
    }

    findAllStatus() {
        return this.statusRepo.find({ order: { STATUS_ID: 'ASC' } });
    }

    findAllType() {
        return this.typeRepo.find({ order: { TYPE_ID: 'ASC' } });
    }
}
