import {
    BadRequestException,
    Inject,
    Injectable,
    NotFoundException,
    Optional,
    forwardRef,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { applyDynamicFilters } from 'src/common/helpers/query.helper';

import { ISUAT_REQUEST } from 'src/common/Entities/webform/table/ISUAT_REQUEST.entity';
import { FORMMST } from 'src/common/Entities/webform/table/FORMMST.entity';
import { FLOW } from 'src/common/Entities/webform/table/FLOW.entity';

import { FormCreateService } from 'src/webform/form/create-form.service';
import { FormService } from 'src/webform/form/form.service';
import { RepService } from 'src/webform/rep/rep.service';
import { FormLinkService } from 'src/webform/form-link/form-link.service';
import { HandleFileFormService } from 'src/webform/handle-file-form/handle-file-form.service';
import { FormDto } from 'src/webform/form/dto/form.dto';

import { groupByFormKey, lookupUser, makeFormKey } from '../isform-batch.helper';
import { IsUatRepository, TesterApprover } from './is-uat.repository';
import { CreateIsUatDto } from './dto/create-is-uat.dto';
import { SearchIsUatDto } from './dto/search-is-uat.dto';
import { SubmitUatResultDto } from './dto/submit-checksheet-result.dto';
import { computeUatSummary, UAT_PASS_THRESHOLD_PCT } from './is-uat-summary.helper';
import { IsDevGatesService } from '../is-dev/is-dev-gates.service';

@Injectable()
export class IsUatService {
    constructor(
        @InjectRepository(ISUAT_REQUEST, 'mitsuConnection')
        private readonly reqRepo: Repository<ISUAT_REQUEST>,
        private readonly repo: IsUatRepository,
        private readonly formCreateService: FormCreateService,
        private readonly formService: FormService,
        private readonly repService: RepService,
        private readonly formLinkService: FormLinkService,
        private readonly fileService: HandleFileFormService,
        @Optional()
        @Inject(forwardRef(() => IsDevGatesService))
        private readonly isDevGatesService?: IsDevGatesService,
    ) {}

    private buildFormUrl(baseUrl: string | null | undefined, k: FormDto): string {
        const page = String(baseUrl || '').trim();
        if (!page) return '';
        const sep = page.includes('?') ? '&' : '?';
        return `${page}${sep}no=${k.NFRMNO}&orgNo=${k.VORGNO}&y=${k.CYEAR}&y2=${k.CYEAR2}&runNo=${k.NRUNNO}`;
    }

    private isDraftFlag(draft?: string | boolean): boolean {
        if (typeof draft === 'boolean') return draft;
        const normalized = String(draft ?? '').trim().toLowerCase();
        return normalized === '0' || normalized === '1' || normalized === 'true';
    }

    private toNullableString(val?: string | null): string | null {
        const trimmed = String(val ?? '').trim();
        return trimmed ? trimmed : null;
    }

    private toNullableDate(val?: string | Date | null): Date | null {
        if (!val) return null;
        if (val instanceof Date) return Number.isNaN(val.getTime()) ? null : val;
        const trimmed = String(val).trim();
        if (!trimmed) return null;
        const parsed = new Date(trimmed);
        return Number.isNaN(parsed.getTime()) ? null : parsed;
    }

    /**
     * Parse & deduplicate tester employee numbers from JSON string, array, or CSV.
     * Also flattens mixed multipart payloads where an array contains JSON-encoded arrays.
     */
    private parseTesters(raw?: string | string[]): string[] {
        const flatten = (val: unknown): string[] => {
            if (val === null || val === undefined) return [];
            if (Array.isArray(val)) {
                return val.flatMap((entry) => flatten(entry));
            }
            if (typeof val === 'string') {
                const trimmed = val.trim();
                if (!trimmed) return [];
                if (trimmed.startsWith('[')) {
                    try {
                        const parsed = JSON.parse(trimmed);
                        return flatten(parsed);
                    } catch {
                        // fall through to CSV split
                    }
                }
                return trimmed
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean);
            }
            const str = String(val).trim();
            return str ? [str] : [];
        };

        const seen = new Set<string>();
        const result: string[] = [];
        for (const empno of flatten(raw)) {
            if (empno && !seen.has(empno)) {
                seen.add(empno);
                result.push(empno);
            }
        }
        return result;
    }

    private normalizeSpecRefs(raw?: string | string[]): string | null {
        if (!raw) return null;
        if (Array.isArray(raw)) {
            const cleaned = raw.map((v) => String(v ?? '').trim()).filter(Boolean);
            return cleaned.length ? JSON.stringify(cleaned) : null;
        }
        const trimmed = String(raw).trim();
        return trimmed || null;
    }

    private parseChecksheetItems(raw?: string | Record<string, any>[]): Record<string, any>[] {
        let list: any[] = [];
        if (Array.isArray(raw)) {
            list = raw;
        } else if (typeof raw === 'string') {
            const trimmed = raw.trim();
            if (trimmed) {
                try {
                    const parsed = JSON.parse(trimmed);
                    if (Array.isArray(parsed)) list = parsed;
                } catch {
                    throw new BadRequestException('Invalid CHECKSHEET_ITEMS JSON format');
                }
            }
        }

        return list
            .filter((item) => item && typeof item === 'object')
            .map((item, idx) => ({
                SEQ: Number.isFinite(Number(item.SEQ)) ? Number(item.SEQ) : idx + 1,
                TOPIC_SEQ: Number.isFinite(Number(item.TOPIC_SEQ)) ? Number(item.TOPIC_SEQ) : null,
                SUB_SEQ: Number.isFinite(Number(item.SUB_SEQ)) ? Number(item.SUB_SEQ) : null,
                ITEM_NO: this.toNullableString(item.ITEM_NO),
                MAIN_TOPIC: this.toNullableString(item.MAIN_TOPIC),
                SCENARIO: String(item.SCENARIO ?? '').trim(),
                TEST_STEPS: this.toNullableString(item.TEST_STEPS),
                EXPECTED_RESULT: this.toNullableString(item.EXPECTED_RESULT),
                REMARK: this.toNullableString(item.REMARK),
            }))
            .filter((item) => item.SCENARIO || item.TEST_STEPS || item.EXPECTED_RESULT || item.REMARK);
    }

    private findTesterFlowTemplate(flows: FLOW[]): FLOW | null {
        const nonStart = flows.filter((f) => String(f.CSTEPNO || '').trim() !== '--');
        if (nonStart.length === 0) return null;

        return (
            nonStart.find((f) => String(f.CSTEPNO || '').trim() === '19') ||
            nonStart.find((f) => String(f.CEXTDATA || '').trim() === '10') ||
            nonStart.find((f) => String(f.VAPVNO || '').trim().toUpperCase() === 'SYSTEM') ||
            nonStart.find((f) => String(f.CTYPE || '').trim() === '3') ||
            nonStart[0]
        );
    }

    private async resolveFormMaster(dto: CreateIsUatDto): Promise<FORMMST> {
        if (dto.NFRMNO && dto.VORGNO && dto.CYEAR) {
            const byKey = await this.repo.findFormMasterByKey(
                Number(dto.NFRMNO),
                String(dto.VORGNO).trim(),
                String(dto.CYEAR).trim(),
            );
            if (byKey) return byKey;
        }

        const byVaname = await this.repo.findFormMasterByVaname('IS-UAT');
        if (!byVaname) {
            throw new NotFoundException("Form master 'IS-UAT' not found in WEBFORM.FORMMST");
        }
        return byVaname;
    }

    private async resolveTesterApprovers(
        mst: FORMMST,
        testers: string[],
    ): Promise<TesterApprover[]> {
        return Promise.all(
            testers.map(async (empno) => {
                const rep = await this.repService
                    .getRepresent({
                        NFRMNO: mst.NNO,
                        VORGNO: mst.VORGNO,
                        CYEAR: mst.CYEAR,
                        VEMPNO: empno,
                    })
                    .catch(() => empno);
                return {
                    VAPVNO: empno,
                    VREPNO: String(rep || empno).trim(),
                };
            }),
        );
    }

    /**
     * Create IS-UAT form + Webflow approval flow (with 1 approval flow row per
     * selected tester) + ISUAT_REQUEST + ISUAT_TESTER + ISUAT_CHECKSHEET +
     * attachments + FORM_LINK.
     */
    async create(ip: string, dto: CreateIsUatDto, files?: Express.Multer.File[]) {
        const mst = await this.resolveFormMaster(dto);

        const form1Key: FormDto = {
            NFRMNO: Number(dto.REF_NFRMNO),
            VORGNO: String(dto.REF_VORGNO).trim(),
            CYEAR: String(dto.REF_CYEAR).trim(),
            CYEAR2: String(dto.REF_CYEAR2).trim(),
            NRUNNO: Number(dto.REF_NRUNNO),
        };

        const form1 = await this.repo.findForm1One(form1Key);
        if (!form1) {
            throw new NotFoundException('Reference FORM-1 not found in ISDEV_REQUEST');
        }

        const isDraft = this.isDraftFlag(dto.DRAFT);
        const inputBy = String(dto.INPUTBY || dto.REQBY || dto.DEV_PIC || '').trim();
        const reqBy = String(dto.REQBY || dto.DEV_PIC || dto.INPUTBY || '').trim();
        const devPic = String(dto.DEV_PIC || reqBy || inputBy).trim();
        let uatTitle = String(dto.UAT_TITLE || '').trim();
        let testers = this.parseTesters(dto.TESTERS);
        const checksheetItems = this.parseChecksheetItems(dto.CHECKSHEET_ITEMS);

        if (!reqBy || !inputBy) {
            throw new BadRequestException('REQBY / INPUTBY is required to create IS-UAT');
        }

        if (isDraft && testers.length === 0 && form1.REQ_PIC) {
            testers = [String(form1.REQ_PIC).trim()];
        }

        if (!isDraft) {
            if (!uatTitle) {
                throw new BadRequestException('กรุณาระบุ UAT Title / Scope ก่อนส่งอนุมัติ');
            }
            if (testers.length < 1) {
                throw new BadRequestException(
                    'กรุณาเลือก Requester หรือ User Tester อย่างน้อย 1 คนก่อนส่งอนุมัติ',
                );
            }
        } else if (!uatTitle) {
            uatTitle = `UAT - ${String(form1.TITLE || 'Draft').trim()}`;
        }

        const startDate = this.toNullableDate(dto.UAT_START_DATE);
        const endDate = this.toNullableDate(dto.UAT_END_DATE);
        if (startDate && endDate && endDate < startDate) {
            throw new BadRequestException('UAT Target End Date ต้องไม่น้อยกว่า Start Date');
        }

        let devSeq: number | null =
            dto.DEV_SEQ !== undefined && dto.DEV_SEQ !== null && Number.isFinite(Number(dto.DEV_SEQ))
                ? Number(dto.DEV_SEQ)
                : null;
        if (devSeq === null && devPic) {
            const devRow = await this.repo.findDeveloper(form1Key, devPic);
            if (devRow?.DEV_SEQ !== undefined && devRow?.DEV_SEQ !== null) {
                devSeq = Number(devRow.DEV_SEQ);
            }
        }

        const createRes: any = await this.formCreateService.create(
            {
                NFRMNO: mst.NNO,
                VORGNO: mst.VORGNO,
                CYEAR: mst.CYEAR,
                REQBY: reqBy,
                INPUTBY: inputBy,
                REMARK: String(dto.REMARK ?? '').trim(),
                ...(isDraft ? { DRAFT: '0' } : {}),
            },
            ip,
        );

        if (!createRes?.status) {
            throw new BadRequestException(
                createRes?.message?.message ||
                    createRes?.message ||
                    'Failed to create IS-UAT form and approval flow',
            );
        }

        const formKey: FormDto = {
            NFRMNO: Number(createRes.data?.NFRMNO ?? mst.NNO),
            VORGNO: String(createRes.data?.VORGNO ?? mst.VORGNO),
            CYEAR: String(createRes.data?.CYEAR ?? mst.CYEAR),
            CYEAR2: String(createRes.data?.CYEAR2 ?? new Date().getFullYear()),
            NRUNNO: Number(createRes.data?.NRUNNO),
        };

        // Expand tester approval flow so approval row count === selected testers count
        let testerFlows: FLOW[] = [];
        if (testers.length > 0) {
            const testerApprovers = await this.resolveTesterApprovers(mst, testers);
            const currentFlows = await this.repo.findFlowsByFormKey(formKey);
            const templateStep = this.findTesterFlowTemplate(currentFlows);

            if (templateStep) {
                testerFlows = await this.repo.replaceTesterFlowStep(
                    formKey,
                    templateStep,
                    testerApprovers,
                );
            } else {
                testerFlows = await this.repo.createFallbackTesterFlowStep(
                    formKey,
                    mst.VFORMPAGE || '',
                    testerApprovers,
                );
            }
        }

        const hasF3Key = Boolean(
            dto.F3_NFRMNO && dto.F3_VORGNO && dto.F3_CYEAR && dto.F3_CYEAR2 && dto.F3_NRUNNO,
        );
        const now = new Date();

        const saved = await this.repo.saveRequest({
            ...formKey,
            REF_NFRMNO: form1Key.NFRMNO,
            REF_VORGNO: form1Key.VORGNO,
            REF_CYEAR: form1Key.CYEAR,
            REF_CYEAR2: form1Key.CYEAR2,
            REF_NRUNNO: form1Key.NRUNNO,
            DEV_PIC: devPic,
            DEV_SEQ: devSeq,
            F3_NFRMNO: hasF3Key ? Number(dto.F3_NFRMNO) : null,
            F3_VORGNO: hasF3Key ? String(dto.F3_VORGNO).trim() : null,
            F3_CYEAR: hasF3Key ? String(dto.F3_CYEAR).trim() : null,
            F3_CYEAR2: hasF3Key ? String(dto.F3_CYEAR2).trim() : null,
            F3_NRUNNO: hasF3Key ? Number(dto.F3_NRUNNO) : null,
            UAT_TITLE: uatTitle,
            TEST_ENV: this.toNullableString(dto.TEST_ENV),
            UAT_START_DATE: startDate,
            UAT_END_DATE: endDate,
            SPEC_REFS: this.normalizeSpecRefs(dto.SPEC_REFS),
            REMARK: this.toNullableString(dto.REMARK),
            CREATED_BY: inputBy,
            CREATED_AT: now,
            UPDATED_BY: inputBy,
            UPDATED_AT: now,
        });

        await this.repo.replaceTesters(
            formKey,
            testers.map((empno) => ({
                ...formKey,
                TESTER_EMPNO: empno,
                TEST_STATUS: 'PENDING',
                CREATED_AT: now,
            })),
        );

        if (checksheetItems.length > 0) {
            await this.repo.replaceChecksheets(
                formKey,
                checksheetItems.map((item, idx) => ({
                    ...formKey,
                    SEQ: idx + 1,
                    TOPIC_SEQ: item.TOPIC_SEQ,
                    SUB_SEQ: item.SUB_SEQ,
                    ITEM_NO: item.ITEM_NO,
                    MAIN_TOPIC: item.MAIN_TOPIC,
                    SCENARIO: item.SCENARIO || '-',
                    TEST_STEPS: item.TEST_STEPS,
                    EXPECTED_RESULT: item.EXPECTED_RESULT,
                    TEST_RESULT: 'PENDING',
                    REMARK: item.REMARK,
                })),
            );
        }

        if (files && files.length > 0) {
            await this.fileService.insertFiles(
                {
                    ...formKey,
                    FORM_TYPE: 'IS',
                    FILE_CODE: 'FILE',
                    CREATEBY: inputBy,
                },
                files,
            );
        }

        const [form1No, uatFormNo] = await Promise.all([
            this.formService.getFormno(form1Key).catch(() => ''),
            this.formService.getFormno(formKey).catch(() => ''),
        ]);

        if (form1No && uatFormNo) {
            await this.formLinkService.create({
                VFORM1: form1No,
                VFORM2: uatFormNo,
            });
        }

        const created = await this.search(formKey);
        return {
            status: true,
            draft: isDraft,
            formKey,
            formNo: uatFormNo || null,
            formUrl: this.buildFormUrl(mst.VFORMPAGE, formKey),
            testerCount: testers.length,
            testerFlowCount: testerFlows.length,
            data: created[0] || saved,
        };
    }

    async search(q: SearchIsUatDto) {
        const qb = this.reqRepo
            .createQueryBuilder('uat')
            .leftJoinAndSelect('uat.form', 'form')
            .leftJoinAndSelect('form.formmst', 'formmst')
            .leftJoinAndSelect('uat.testers', 'testers')
            .orderBy('uat.NRUNNO', 'DESC');

        await applyDynamicFilters(qb, q, 'uat');
        const rows = await qb.getMany();
        if (rows.length === 0) return rows;

        const formKeys = rows.map((r) => ({
            NFRMNO: r.NFRMNO,
            VORGNO: r.VORGNO,
            CYEAR: r.CYEAR,
            CYEAR2: r.CYEAR2,
            NRUNNO: r.NRUNNO,
        }));

        const [flows, files, checksheets, checksheetResults] = await Promise.all([
            this.repo.findFlowsByFormKeys(formKeys),
            this.repo.findFilesByFormKeys(formKeys),
            this.repo.findChecksheetsByFormKeys(formKeys),
            this.repo.findChecksheetResultsByFormKeys(formKeys),
        ]);

        const empNos: Array<string | null | undefined> = [];
        for (const r of rows) {
            empNos.push(r.DEV_PIC);
            for (const t of r.testers || []) {
                empNos.push(t.TESTER_EMPNO);
            }
        }
        const userMap = await this.repo.findUsersByEmpNos(empNos);

        const flowsByKey = groupByFormKey(flows);
        const filesByKey = groupByFormKey(files);
        const checksheetsByKey = groupByFormKey(checksheets);
        const resultsByKey = groupByFormKey(checksheetResults);

        for (const row of rows as any[]) {
            const key = makeFormKey(row);
            if (row.form) {
                row.form.flow = flowsByKey.get(key) ?? [];
            }
            row.files = filesByKey.get(key) ?? [];
            row.checksheets = (checksheetsByKey.get(key) ?? []).sort(
                (a, b) => Number(a.SEQ) - Number(b.SEQ),
            );
            row.checksheetResults = resultsByKey.get(key) ?? [];
            row.uatSummary = computeUatSummary({
                cst: row.form?.CST,
                testers: row.testers,
                checksheets: row.checksheets,
                checksheetResults: row.checksheetResults,
            });
            row.devInfo = lookupUser(userMap, row.DEV_PIC);
            if (Array.isArray(row.testers)) {
                row.testers = row.testers.map((t: any) => ({
                    ...t,
                    testerInfo: lookupUser(userMap, t.TESTER_EMPNO),
                }));
            }
        }

        return rows;
    }

    /**
     * Save per-tester checksheet results into ISUAT_CHECKSHEET_RESULT,
     * update ISUAT_TESTER status and ISUAT_CHECKSHEET aggregate, and return
     * the live 80% UAT summary across all testers.
     */
    async submitResult(dto: SubmitUatResultDto) {
        const formKey: FormDto = {
            NFRMNO: Number(dto.NFRMNO),
            VORGNO: String(dto.VORGNO).trim(),
            CYEAR: String(dto.CYEAR).trim(),
            CYEAR2: String(dto.CYEAR2).trim(),
            NRUNNO: Number(dto.NRUNNO),
        };
        const testerEmpno = String(dto.TESTER_EMPNO || '').trim();
        if (!testerEmpno) {
            throw new BadRequestException('TESTER_EMPNO is required');
        }

        const existingRows = await this.search(formKey);
        const uat = existingRows[0] as any;
        if (!uat) {
            throw new NotFoundException('IS-UAT record not found');
        }

        const now = new Date();
        const normalizedResults = (dto.RESULTS || []).map((item) => {
            const raw = String(item.TEST_RESULT || 'PENDING').trim().toUpperCase();
            const testResult = ['PASS', 'FAIL', 'NA', 'PENDING'].includes(raw) ? raw : 'PENDING';
            return {
                ...formKey,
                SEQ: Number(item.SEQ),
                TESTER_EMPNO: testerEmpno,
                TEST_RESULT: testResult,
                ACTUAL_RESULT: this.toNullableString(item.ACTUAL_RESULT),
                REMARK: this.toNullableString(item.REMARK),
                TESTED_AT: now,
            };
        });

        await this.repo.replaceTesterChecksheetResults(formKey, testerEmpno, normalizedResults);

        // Compute this tester's status (PASS if tester's passRate >= 80% or no FAIL)
        const testerPass = normalizedResults.filter((r) => r.TEST_RESULT === 'PASS').length;
        const testerFail = normalizedResults.filter((r) => r.TEST_RESULT === 'FAIL').length;
        const testerEval = testerPass + testerFail;
        const testerPct = testerEval > 0 ? (testerPass / testerEval) * 100 : 100;
        const testerStatus = testerPct >= UAT_PASS_THRESHOLD_PCT ? 'PASS' : 'FAIL';

        await this.repo.updateTesterStatus(formKey, testerEmpno, {
            TEST_STATUS: testerStatus,
            CHECKED_AT: now,
            REMARK: this.toNullableString(dto.REMARK),
        });

        // Keep ISUAT_CHECKSHEET item-level TEST_RESULT synced for single-tester/legacy views
        for (const r of normalizedResults) {
            await this.repo.updateChecksheetItemResult(formKey, r.SEQ, {
                TEST_RESULT: r.TEST_RESULT,
                ACTUAL_RESULT: r.ACTUAL_RESULT,
                TESTED_BY: testerEmpno,
                TESTED_AT: now,
            });
        }

        const refreshed = await this.search(formKey);
        const updated = refreshed[0] as any;
        if (
            this.isDevGatesService &&
            updated?.REF_NFRMNO != null &&
            updated?.REF_NRUNNO != null &&
            String(updated?.form?.CST ?? '').trim() === '2' &&
            updated?.uatSummary?.isPassed
        ) {
            await this.isDevGatesService.syncCompletionByForm1({
                NFRMNO: Number(updated.REF_NFRMNO),
                VORGNO: String(updated.REF_VORGNO ?? '').trim(),
                CYEAR: String(updated.REF_CYEAR ?? '').trim(),
                CYEAR2: String(updated.REF_CYEAR2 ?? '').trim(),
                NRUNNO: Number(updated.REF_NRUNNO),
            });
        }
        return {
            status: true,
            testerStatus,
            uatSummary: updated?.uatSummary ?? null,
            data: updated ?? null,
        };
    }

    async findByForm1(q: {
        REF_NFRMNO: number;
        REF_VORGNO: string;
        REF_CYEAR: string;
        REF_CYEAR2: string;
        REF_NRUNNO: number;
    }) {
        return this.search(q);
    }
}
