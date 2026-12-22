import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { applyDynamicFilters } from 'src/common/helpers/query.helper';

import { ISFORM2_REQUEST } from 'src/common/Entities/webform/table/ISFORM2_REQUEST.entity';
import { ISFORM2_PREDRAFT } from 'src/common/Entities/webform/table/ISFORM2_PREDRAFT.entity';
import { ISDEV_REQUEST } from 'src/common/Entities/webform/table/ISDEV_REQUEST.entity';
import { ISDEV_DEVELOPER } from 'src/common/Entities/webform/table/ISDEV_DEVELOPER.entity';
import { FORMMST } from 'src/common/Entities/webform/table/FORMMST.entity';
import { IS_FILE } from 'src/common/Entities/webform/table/IS_FILE.entity';

import { FormCreateService } from 'src/webform/form/create-form.service';
import { FormService } from 'src/webform/form/form.service';
import { FlowService } from 'src/webform/flow/flow.service';
import { DoactionFlowService } from 'src/webform/flow/doaction.service';
import { FormLinkService } from 'src/webform/form-link/form-link.service';
import { HandleFileFormService } from 'src/webform/handle-file-form/handle-file-form.service';
import { FormDto } from 'src/webform/form/dto/form.dto';

import { IsForm3Service } from '../is-form3/is-form3.service';
import { groupByFormKey, lookupUser, makeFormKey } from '../isform-batch.helper';
import { IsForm2Repository } from './is-form2.repository';
import { AutoCreateIsForm2Dto } from './dto/auto-create-is-form2.dto';
import { SearchIsForm2Dto } from './dto/search-is-form2.dto';
import { UpdateIsForm2Dto } from './dto/update-is-form2.dto';
import { ConfirmSpecIsForm2Dto } from './dto/confirm-spec-is-form2.dto';
import { GetPreDraftIsForm2Dto, SavePreDraftIsForm2Dto } from './dto/predraft-is-form2.dto';
import { AddMeetingIsForm2Dto, ListMeetingIsForm2Dto } from './dto/meeting-is-form2.dto';

@Injectable()
export class IsForm2Service {
    constructor(
        @InjectRepository(ISFORM2_REQUEST, 'mitsuConnection')
        private readonly reqRepo: Repository<ISFORM2_REQUEST>,
        @InjectRepository(ISDEV_REQUEST, 'mitsuConnection')
        private readonly form1Repo: Repository<ISDEV_REQUEST>,
        @InjectRepository(ISDEV_DEVELOPER, 'mitsuConnection')
        private readonly devRepo: Repository<ISDEV_DEVELOPER>,
        @InjectRepository(FORMMST, 'mitsuConnection')
        private readonly formmstRepo: Repository<FORMMST>,
        @InjectRepository(IS_FILE, 'mitsuConnection')
        private readonly fileRepo: Repository<IS_FILE>,
        private readonly repo: IsForm2Repository,
        private readonly formCreateService: FormCreateService,
        private readonly formService: FormService,
        private readonly flowService: FlowService,
        private readonly doactionFlowService: DoactionFlowService,
        private readonly formLinkService: FormLinkService,
        private readonly fileService: HandleFileFormService,
        private readonly isForm3Service: IsForm3Service,
    ) {}

    private buildFormUrl(baseUrl: string | null, k: FormDto): string {
        const page = baseUrl || 'http://localhost/form/isform/FORM-2/form/main';
        const sep = page.includes('?') ? '&' : '?';
        return `${page}${sep}no=${k.NFRMNO}&orgNo=${k.VORGNO}&y=${k.CYEAR}&y2=${k.CYEAR2}&runNo=${k.NRUNNO}`;
    }

    private async getForm2Master(): Promise<FORMMST> {
        const mst = await this.formmstRepo.findOne({
            where: { VANAME: 'IS-FORM2', CSTATUS: '1' },
        });
        if (!mst) {
            throw new NotFoundException(
                "Form master 'IS-FORM2' not found in WEBFORM.FORMMST",
            );
        }
        return mst;
    }

    private toFlag(val: any, fallback = '0'): string {
        if (val === undefined || val === null) return fallback;
        return String(val) === '1' || val === true ? '1' : '0';
    }

    private isReadinessComplete(row: Partial<ISFORM2_REQUEST>): boolean {
        return (
            String(row.CHK_SCOPE) === '1' &&
            String(row.CHK_MOCKUP) === '1' &&
            String(row.CHK_LOGIC) === '1' &&
            String(row.CHK_DATA_SOURCE) === '1' &&
            String(row.CHK_ACCEPTANCE) === '1'
        );
    }

    async search(q: SearchIsForm2Dto) {
        const qb = this.reqRepo
            .createQueryBuilder('f2')
            .leftJoinAndSelect('f2.form', 'form')
            .leftJoinAndSelect('form.formmst', 'formmst')
            .leftJoinAndSelect('f2.form1', 'form1')
            .leftJoinAndSelect('form1.form', 'form1Form')
            .leftJoinAndSelect('form1Form.formmst', 'form1Formmst')
            .orderBy('f2.NRUNNO', 'DESC');

        if (q && typeof (q as any).flow === 'object') {
            qb.leftJoin('form.flow', 'flow');
        }
        if (q && typeof (q as any).developers === 'object') {
            qb.leftJoin('form1.developers', 'developers');
        }

        await applyDynamicFilters(qb, q, 'f2');
        const rows = await qb.getMany();
        if (rows.length === 0) return rows;

        const form2Keys = rows.map((r) => ({
            NFRMNO: r.NFRMNO,
            VORGNO: r.VORGNO,
            CYEAR: r.CYEAR,
            CYEAR2: r.CYEAR2,
            NRUNNO: r.NRUNNO,
        }));

        const form1Keys = rows
            .filter((r) => r.form1)
            .map((r) => ({
                NFRMNO: r.form1.NFRMNO,
                VORGNO: r.form1.VORGNO,
                CYEAR: r.form1.CYEAR,
                CYEAR2: r.form1.CYEAR2,
                NRUNNO: r.form1.NRUNNO,
            }));

        const [flows, developers, files] = await Promise.all([
            this.repo.findFlowsByFormKeys(form2Keys),
            this.repo.findDevelopersByFormKeys(form1Keys),
            this.repo.findFilesByFormKeys(form2Keys),
        ]);

        const empNos: Array<string | null | undefined> = [];
        for (const r of rows) {
            empNos.push(r.USER_SIGN_EMPNO, r.IS_SIGN_EMPNO);
        }
        for (const d of developers) {
            empNos.push(d.DEV_PIC);
        }
        const userMap = await this.repo.findUsersByEmpNos(empNos);

        const flowsByKey = groupByFormKey(flows);
        const filesByKey = groupByFormKey(files);
        const devsByForm1Key = groupByFormKey(developers);

        for (const dev of developers as any[]) {
            dev.info = lookupUser(userMap, dev.DEV_PIC);
        }

        for (const row of rows as any[]) {
            const f2Key = makeFormKey(row);
            if (row.form) {
                row.form.flow = flowsByKey.get(f2Key) ?? [];
            }
            if (row.form1) {
                const f1Key = makeFormKey(row.form1);
                row.form1.developers = devsByForm1Key.get(f1Key) ?? [];
            }
            row.userSignerInfo = lookupUser(userMap, row.USER_SIGN_EMPNO);
            row.isSignerInfo = lookupUser(userMap, row.IS_SIGN_EMPNO);
            row.files = filesByKey.get(f2Key) ?? [];
        }

        return rows;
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

    /**
     * Auto-create 1 Draft IS-FORM2 referencing FORM-1 (idempotent per FORM-1).
     * Triggered when developer(s) are assigned on FORM-1.
     */
    async autoCreateFromForm1(dto: AutoCreateIsForm2Dto, ip: string) {
        const mst = await this.getForm2Master();

        const form1Key: FormDto = {
            NFRMNO: Number(dto.REF_NFRMNO),
            VORGNO: dto.REF_VORGNO,
            CYEAR: dto.REF_CYEAR,
            CYEAR2: dto.REF_CYEAR2,
            NRUNNO: Number(dto.REF_NRUNNO),
        };

        const form1 = await this.form1Repo.findOne({ where: form1Key });
        if (!form1) {
            throw new NotFoundException('Reference FORM-1 not found in ISDEV_REQUEST');
        }

        // Idempotency: 1 active IS-FORM2 per FORM-1
        const existingList = await this.repo.findByRefForm1({
            REF_NFRMNO: form1Key.NFRMNO,
            REF_VORGNO: form1Key.VORGNO,
            REF_CYEAR: form1Key.CYEAR,
            REF_CYEAR2: form1Key.CYEAR2,
            REF_NRUNNO: form1Key.NRUNNO,
        });

        const activeExisting = existingList.find(
            (item) => item.form && String(item.form.CST) !== '3',
        );
        if (activeExisting) {
            const existingKey: FormDto = {
                NFRMNO: activeExisting.NFRMNO,
                VORGNO: activeExisting.VORGNO,
                CYEAR: activeExisting.CYEAR,
                CYEAR2: activeExisting.CYEAR2,
                NRUNNO: activeExisting.NRUNNO,
            };
            return {
                status: true,
                idempotent: true,
                formKey: existingKey,
                formUrl: this.buildFormUrl(mst.VFORMPAGE, existingKey),
            };
        }

        const developers = await this.devRepo.find({
            where: form1Key,
            order: { DEV_SEQ: 'ASC' },
        });
        const leadDevPic = String(developers[0]?.DEV_PIC || '').trim();
        const reqPic = String(form1.REQ_PIC || '').trim();
        const approverEmpNo = String(dto.APPROVER_EMPNO || dto.CREATED_BY || '').trim();

        const reqBy = reqPic || leadDevPic || approverEmpNo;
        const inputBy = leadDevPic || reqPic || approverEmpNo;
        if (!reqBy || !inputBy) {
            throw new BadRequestException(
                'Unable to resolve REQBY / INPUTBY for IS-FORM2 creation',
            );
        }

        const form1No = await this.formService.getFormno(form1Key).catch(() => '');

        const createRes: any = await this.formCreateService.create(
            {
                NFRMNO: mst.NNO,
                VORGNO: mst.VORGNO,
                CYEAR: mst.CYEAR,
                REQBY: reqBy,
                INPUTBY: inputBy,
                REMARK: `Spec Confirmation for ${form1No || 'FORM-1'} (${form1.TITLE || ''})`.trim(),
                DRAFT: '1',
            },
            ip,
        );

        if (!createRes?.status) {
            throw new BadRequestException(
                createRes?.message?.message ||
                    createRes?.message ||
                    'Failed to create IS-FORM2 draft',
            );
        }

        const form2Key: FormDto = {
            NFRMNO: Number(createRes.data?.NFRMNO ?? mst.NNO),
            VORGNO: String(createRes.data?.VORGNO ?? mst.VORGNO),
            CYEAR: String(createRes.data?.CYEAR ?? mst.CYEAR),
            CYEAR2: String(createRes.data?.CYEAR2 ?? new Date().getFullYear()),
            NRUNNO: Number(createRes.data?.NRUNNO),
        };

        // Bind User Sign-Off (step 01) and IS Technical Sign-Off (step 02)
        if (reqPic) {
            await this.flowService.updateFlow({
                condition: { ...form2Key, CEXTDATA: '01' },
                VAPVNO: reqPic,
            });
        }
        const isApprover = approverEmpNo || leadDevPic;
        if (isApprover) {
            await this.flowService.updateFlow({
                condition: { ...form2Key, CEXTDATA: '02' },
                VAPVNO: isApprover,
            });
        }

        const preDraft = await this.repo
            .findPreDraft({
                REF_NFRMNO: form1Key.NFRMNO,
                REF_VORGNO: form1Key.VORGNO,
                REF_CYEAR: form1Key.CYEAR,
                REF_CYEAR2: form1Key.CYEAR2,
                REF_NRUNNO: form1Key.NRUNNO,
            })
            .catch(() => null);

        const now = new Date();
        await this.repo.saveRequest({
            ...form2Key,
            REF_NFRMNO: form1Key.NFRMNO,
            REF_VORGNO: form1Key.VORGNO,
            REF_CYEAR: form1Key.CYEAR,
            REF_CYEAR2: form1Key.CYEAR2,
            REF_NRUNNO: form1Key.NRUNNO,
            ...(preDraft
                ? {
                      SCOPE_IN: preDraft.SCOPE_IN ?? null,
                      SCOPE_OUT: preDraft.SCOPE_OUT ?? null,
                      INPUT_SPEC: preDraft.INPUT_SPEC ?? null,
                      PROCESS_SPEC: preDraft.PROCESS_SPEC ?? null,
                      OUTPUT_SPEC: preDraft.OUTPUT_SPEC ?? null,
                      PERMISSION_SPEC: preDraft.PERMISSION_SPEC ?? null,
                      ACCEPTANCE_CRITERIA: preDraft.ACCEPTANCE_CRITERIA ?? null,
                      CHK_SCOPE: preDraft.CHK_SCOPE ?? '0',
                      CHK_MOCKUP: preDraft.CHK_MOCKUP ?? '0',
                      CHK_LOGIC: preDraft.CHK_LOGIC ?? '0',
                      CHK_DATA_SOURCE: preDraft.CHK_DATA_SOURCE ?? '0',
                      CHK_ACCEPTANCE: preDraft.CHK_ACCEPTANCE ?? '0',
                  }
                : {}),
            APPROVER_EMPNO: approverEmpNo || null,
            CHK_SCOPE: '0',
            CHK_MOCKUP: '0',
            CHK_LOGIC: '0',
            CHK_DATA_SOURCE: '0',
            CHK_ACCEPTANCE: '0',
            STATUS: 0,
            CREATED_BY: dto.CREATED_BY || inputBy,
            CREATED_AT: now,
            UPDATED_BY: dto.CREATED_BY || inputBy,
            UPDATED_AT: now,
        });

        if (form1No) {
            const form2No = await this.formService.getFormno(form2Key).catch(() => '');
            if (form2No) {
                await this.formLinkService.create({
                    VFORM1: form1No,
                    VFORM2: form2No,
                });
            }
        }

        return {
            status: true,
            idempotent: false,
            formKey: form2Key,
            formUrl: this.buildFormUrl(mst.VFORMPAGE, form2Key),
        };
    }

    /**
     * Save Draft or Submit IS-FORM2 Specification + Readiness Checklist + Attachments.
     */
    async update(ip: string, dto: UpdateIsForm2Dto, files?: Express.Multer.File[]) {
        const formKey: FormDto = {
            NFRMNO: Number(dto.NFRMNO),
            VORGNO: dto.VORGNO,
            CYEAR: dto.CYEAR,
            CYEAR2: dto.CYEAR2,
            NRUNNO: Number(dto.NRUNNO),
        };

        const existing = await this.repo.findRequestOne(formKey);
        if (!existing) {
            throw new NotFoundException('IS-FORM2 record not found');
        }

        const isDraft = dto.DRAFT === '0';
        const merged: Partial<ISFORM2_REQUEST> = {
            ...existing,
            ...(dto.SCOPE_IN !== undefined && { SCOPE_IN: dto.SCOPE_IN }),
            ...(dto.SCOPE_OUT !== undefined && { SCOPE_OUT: dto.SCOPE_OUT }),
            ...(dto.INPUT_SPEC !== undefined && { INPUT_SPEC: dto.INPUT_SPEC }),
            ...(dto.PROCESS_SPEC !== undefined && { PROCESS_SPEC: dto.PROCESS_SPEC }),
            ...(dto.OUTPUT_SPEC !== undefined && { OUTPUT_SPEC: dto.OUTPUT_SPEC }),
            ...(dto.PERMISSION_SPEC !== undefined && { PERMISSION_SPEC: dto.PERMISSION_SPEC }),
            ...(dto.ACCEPTANCE_CRITERIA !== undefined && {
                ACCEPTANCE_CRITERIA: dto.ACCEPTANCE_CRITERIA,
            }),
            CHK_SCOPE: this.toFlag(dto.CHK_SCOPE, existing.CHK_SCOPE),
            CHK_MOCKUP: this.toFlag(dto.CHK_MOCKUP, existing.CHK_MOCKUP),
            CHK_LOGIC: this.toFlag(dto.CHK_LOGIC, existing.CHK_LOGIC),
            CHK_DATA_SOURCE: this.toFlag(dto.CHK_DATA_SOURCE, existing.CHK_DATA_SOURCE),
            CHK_ACCEPTANCE: this.toFlag(dto.CHK_ACCEPTANCE, existing.CHK_ACCEPTANCE),
            ...(dto.REMARK !== undefined && { REMARK: dto.REMARK }),
        };

        if (!isDraft) {
            const requiredFields: [keyof ISFORM2_REQUEST, string][] = [
                ['SCOPE_IN', 'ขอบเขตงาน (In-Scope)'],
                ['INPUT_SPEC', 'Input / แหล่งข้อมูล'],
                ['PROCESS_SPEC', 'Process / Business Rules'],
                ['OUTPUT_SPEC', 'Output / หน้าจอ / รายงาน'],
                ['ACCEPTANCE_CRITERIA', 'เกณฑ์การตรวจรับ (Acceptance Criteria)'],
            ];
            for (const [key, label] of requiredFields) {
                if (!String(merged[key] ?? '').trim()) {
                    throw new BadRequestException(`กรุณาระบุ ${label} ให้ครบถ้วนก่อนส่งยืนยัน Spec`);
                }
            }
            if (!this.isReadinessComplete(merged)) {
                throw new BadRequestException(
                    'กรุณาตรวจสอบ Readiness Checklist ให้ครบทั้ง 5 ข้อก่อนส่งยืนยัน Spec',
                );
            }
        }

        const actor = String(dto.EMPNO || existing.UPDATED_BY || existing.CREATED_BY || '').trim();

        if (dto.DELETE_FILES && dto.DELETE_FILES.length > 0) {
            await this.fileService.deleteFileByIds(
                { ...formKey, FORM_TYPE: 'IS' },
                dto.DELETE_FILES,
            );
        }

        if (files && files.length > 0) {
            await this.fileService.insertFiles(
                {
                    ...formKey,
                    FORM_TYPE: 'IS',
                    FILE_CODE: 'SPEC',
                    CREATEBY: actor,
                },
                files,
            );
        }

        await this.repo.saveRequest({
            ...merged,
            STATUS: isDraft ? (existing.STATUS ?? 0) : 1,
            UPDATED_BY: actor,
            UPDATED_AT: new Date(),
        });

        if (!isDraft) {
            await this.repo.updateFormStatus(formKey, '1');
            const actionResult = await this.doactionFlowService.doAction(
                {
                    ...formKey,
                    ACTION: 'approve',
                    EMPNO: actor,
                    REMARK: dto.REMARK ?? '',
                },
                ip,
            );
            if (!actionResult?.status) {
                throw new BadRequestException(
                    actionResult?.message || 'Failed to submit IS-FORM2 for sign-off',
                );
            }
        }

        const updated = await this.search(formKey);
        return updated.length > 0 ? updated[0] : formKey;
    }

    /**
     * Dual Sign-Off Gate (User + IS Technical) or Return to Draft.
     * When both USER and IS have signed off:
     *   1. Marks IS-FORM2 as Spec Confirmed (STATUS = 2, SPEC_CONFIRMED_DATE = now)
     *   2. Syncs ISDEV_REQUEST.SPEC_CONFIRM_ACTUAL = now on FORM-1
     *   3. Auto-creates Draft IS-FORM3 for every assigned developer on FORM-1
     */
    async confirmSpec(ip: string, dto: ConfirmSpecIsForm2Dto) {
        const formKey: FormDto = {
            NFRMNO: Number(dto.NFRMNO),
            VORGNO: dto.VORGNO,
            CYEAR: dto.CYEAR,
            CYEAR2: dto.CYEAR2,
            NRUNNO: Number(dto.NRUNNO),
        };

        const existing = await this.repo.findRequestOne(formKey);
        if (!existing) {
            throw new NotFoundException('IS-FORM2 record not found');
        }

        const now = new Date();

        if (dto.ACTION === 'return') {
            await this.repo.saveRequest({
                ...existing,
                STATUS: 0,
                USER_SIGN_EMPNO: null,
                USER_SIGN_AT: null,
                IS_SIGN_EMPNO: null,
                IS_SIGN_AT: null,
                SPEC_CONFIRMED_DATE: null,
                REMARK: dto.REMARK ?? existing.REMARK,
                UPDATED_BY: dto.EMPNO,
                UPDATED_AT: now,
            });
            try {
                await this.doactionFlowService.doAction(
                    {
                        ...formKey,
                        ACTION: 'return',
                        EMPNO: dto.EMPNO,
                        REMARK: dto.REMARK ?? '',
                    },
                    ip,
                );
            } catch {
                // Return state is already persisted on ISFORM2_REQUEST
            }
            await this.repo.updateFormStatus(formKey, '0');

            const rows = await this.search(formKey);
            return {
                status: true,
                returned: true,
                specConfirmed: false,
                form2: rows[0] || null,
            };
        }

        if (!dto.SIDE) {
            throw new BadRequestException('SIDE (USER or IS) is required when confirming spec');
        }

        if (!this.isReadinessComplete(existing)) {
            throw new BadRequestException(
                'Readiness Checklist ยังไม่ครบทั้ง 5 ข้อ ไม่สามารถยืนยัน Spec ได้',
            );
        }

        const nextData: Partial<ISFORM2_REQUEST> = {
            ...existing,
            ...(dto.SIDE === 'USER'
                ? { USER_SIGN_EMPNO: dto.EMPNO, USER_SIGN_AT: now }
                : { IS_SIGN_EMPNO: dto.EMPNO, IS_SIGN_AT: now }),
            ...(dto.REMARK !== undefined && { REMARK: dto.REMARK }),
            UPDATED_BY: dto.EMPNO,
            UPDATED_AT: now,
        };

        const bothSigned = Boolean(nextData.USER_SIGN_EMPNO && nextData.IS_SIGN_EMPNO);
        if (bothSigned) {
            nextData.STATUS = 2;
            nextData.SPEC_CONFIRMED_DATE = now;
        } else {
            nextData.STATUS = 1;
        }

        await this.repo.saveRequest(nextData);

        // Advance Webflow approval step (best-effort if current user is active approver)
        try {
            await this.doactionFlowService.doAction(
                {
                    ...formKey,
                    ACTION: 'approve',
                    EMPNO: dto.EMPNO,
                    REMARK: dto.REMARK ?? '',
                },
                ip,
            );
        } catch {
            // Dual sign-off state is already persisted on ISFORM2_REQUEST
        }

        let form3Result: any = null;
        if (bothSigned) {
            await this.repo.updateFormStatus(formKey, '2');

            // 1. Sync SPEC_CONFIRM_ACTUAL back to FORM-1
            await this.repo.updateForm1SpecConfirmActual(
                {
                    NFRMNO: existing.REF_NFRMNO,
                    VORGNO: existing.REF_VORGNO,
                    CYEAR: existing.REF_CYEAR,
                    CYEAR2: existing.REF_CYEAR2,
                    NRUNNO: existing.REF_NRUNNO,
                },
                now,
            );

            // 2. Auto-create Draft IS-FORM3 for every assigned developer on FORM-1
            form3Result = await this.isForm3Service.autoCreateFromForm1(
                {
                    REF_NFRMNO: existing.REF_NFRMNO,
                    REF_VORGNO: existing.REF_VORGNO,
                    REF_CYEAR: existing.REF_CYEAR,
                    REF_CYEAR2: existing.REF_CYEAR2,
                    REF_NRUNNO: existing.REF_NRUNNO,
                    APPROVER_EMPNO: existing.APPROVER_EMPNO || existing.IS_SIGN_EMPNO || dto.EMPNO,
                    CREATED_BY: dto.EMPNO,
                },
                ip,
            );
        }

        const rows = await this.search(formKey);
        return {
            status: true,
            specConfirmed: bothSigned,
            form2: rows[0] || null,
            form3Result,
        };
    }

    private resolveRefForm1Key(dto: {
        REF_NFRMNO?: number;
        REF_VORGNO?: string;
        REF_CYEAR?: string;
        REF_CYEAR2?: string;
        REF_NRUNNO?: number;
        F1_NFRMNO?: number;
        F1_VORGNO?: string;
        F1_CYEAR?: string;
        F1_CYEAR2?: string;
        F1_NRUNNO?: number;
    }) {
        const REF_NFRMNO = Number(dto.REF_NFRMNO ?? dto.F1_NFRMNO);
        const REF_VORGNO = String(dto.REF_VORGNO ?? dto.F1_VORGNO ?? '').trim();
        const REF_CYEAR = String(dto.REF_CYEAR ?? dto.F1_CYEAR ?? '').trim();
        const REF_CYEAR2 = String(dto.REF_CYEAR2 ?? dto.F1_CYEAR2 ?? '').trim();
        const REF_NRUNNO = Number(dto.REF_NRUNNO ?? dto.F1_NRUNNO);

        if (!REF_NFRMNO || !REF_VORGNO || !REF_CYEAR || !REF_CYEAR2 || !REF_NRUNNO) {
            throw new BadRequestException('Valid FORM-1 reference key (REF_*) is required');
        }

        return { REF_NFRMNO, REF_VORGNO, REF_CYEAR, REF_CYEAR2, REF_NRUNNO };
    }

    async getPreDraft(dto: GetPreDraftIsForm2Dto) {
        const refKey = this.resolveRefForm1Key(dto);
        const row = await this.repo.findPreDraft(refKey);
        return { status: true, data: row || null };
    }

    async savePreDraft(dto: SavePreDraftIsForm2Dto) {
        const refKey = this.resolveRefForm1Key(dto);
        const existing = await this.repo.findPreDraft(refKey);
        const now = new Date();
        const actor = String(dto.UPDATEBY || dto.EMPNO || dto.SA_EMPNO || '').trim() || null;

        const entity: Partial<ISFORM2_PREDRAFT> = {
            ...refKey,
            SA_EMPNO: dto.SA_EMPNO ?? existing?.SA_EMPNO ?? actor,
            SCOPE_IN: dto.SCOPE_IN ?? existing?.SCOPE_IN ?? null,
            SCOPE_OUT: dto.SCOPE_OUT ?? existing?.SCOPE_OUT ?? null,
            INPUT_SPEC: dto.INPUT_SPEC ?? existing?.INPUT_SPEC ?? null,
            PROCESS_SPEC: dto.PROCESS_SPEC ?? existing?.PROCESS_SPEC ?? null,
            OUTPUT_SPEC: dto.OUTPUT_SPEC ?? existing?.OUTPUT_SPEC ?? null,
            PERMISSION_SPEC: dto.PERMISSION_SPEC ?? existing?.PERMISSION_SPEC ?? null,
            ACCEPTANCE_CRITERIA: dto.ACCEPTANCE_CRITERIA ?? existing?.ACCEPTANCE_CRITERIA ?? null,
            CHK_SCOPE: this.toFlag(dto.CHK_SCOPE, existing?.CHK_SCOPE ?? '0'),
            CHK_MOCKUP: this.toFlag(dto.CHK_MOCKUP, existing?.CHK_MOCKUP ?? '0'),
            CHK_LOGIC: this.toFlag(dto.CHK_LOGIC, existing?.CHK_LOGIC ?? '0'),
            CHK_DATA_SOURCE: this.toFlag(dto.CHK_DATA_SOURCE, existing?.CHK_DATA_SOURCE ?? '0'),
            CHK_ACCEPTANCE: this.toFlag(dto.CHK_ACCEPTANCE, existing?.CHK_ACCEPTANCE ?? '0'),
            CREATED_BY: existing?.CREATED_BY ?? actor,
            CREATED_AT: existing?.CREATED_AT ?? now,
            UPDATED_BY: actor,
            UPDATED_AT: now,
        };

        const saved = await this.repo.savePreDraft(entity);
        return { status: true, data: saved };
    }

    async listMeetings(dto: ListMeetingIsForm2Dto) {
        const refKey = this.resolveRefForm1Key(dto);
        const form1Key: FormDto = {
            NFRMNO: refKey.REF_NFRMNO,
            VORGNO: refKey.REF_VORGNO,
            CYEAR: refKey.REF_CYEAR,
            CYEAR2: refKey.REF_CYEAR2,
            NRUNNO: refKey.REF_NRUNNO,
        };
        const [items, files] = await Promise.all([
            this.repo.listMeetings(refKey),
            this.repo.findFilesByFormKeys([form1Key]),
        ]);

        const enriched = items.map((item) => {
            const matchedFile = item.FILE_NAME
                ? files.find(
                      (f) =>
                          f.FILE_ONAME === item.FILE_NAME ||
                          f.FILE_FNAME === item.FILE_NAME,
                  )
                : undefined;
            return {
                ...item,
                FILE_ID: matchedFile?.FILE_ID ?? null,
                FILE_FNAME: matchedFile?.FILE_FNAME ?? null,
                FILE_ONAME: matchedFile?.FILE_ONAME ?? item.FILE_NAME ?? null,
                FILE_PATH: matchedFile?.FILE_PATH ?? null,
            };
        });

        return { status: true, data: enriched };
    }

    async addMeeting(dto: AddMeetingIsForm2Dto, files?: Express.Multer.File[]) {
        const refKey = this.resolveRefForm1Key(dto);
        const last = await this.repo.findLastMeeting(refKey);
        const nextSeq = (last?.MEETING_SEQ ?? 0) + 1;
        const uploadedName = Array.isArray(files) && files[0]?.originalname ? files[0].originalname : null;
        const meetingDate = new Date(dto.MEETING_DATE);
        if (Number.isNaN(meetingDate.getTime())) {
            throw new BadRequestException('Invalid MEETING_DATE');
        }

        const actor = dto.CREATED_BY ? String(dto.CREATED_BY).trim() : null;
        if (files && files.length > 0) {
            await this.fileService.insertFiles(
                {
                    NFRMNO: refKey.REF_NFRMNO,
                    VORGNO: refKey.REF_VORGNO,
                    CYEAR: refKey.REF_CYEAR,
                    CYEAR2: refKey.REF_CYEAR2,
                    NRUNNO: refKey.REF_NRUNNO,
                    FORM_TYPE: 'IS',
                    FILE_CODE: 'MOM',
                    CREATEBY: actor || '',
                },
                files,
            );
        }

        const saved = await this.repo.saveMeeting({
            ...refKey,
            MEETING_SEQ: nextSeq,
            MEETING_DATE: meetingDate,
            MEETING_TYPE: String(dto.MEETING_TYPE || 'SPEC').trim().toUpperCase(),
            ATTENDEES: dto.ATTENDEES ? String(dto.ATTENDEES).trim() : null,
            SUMMARY: String(dto.SUMMARY || '').trim(),
            FILE_NAME: uploadedName || (dto.FILE_NAME ? String(dto.FILE_NAME).trim() : null),
            CREATED_BY: actor,
            CREATED_AT: new Date(),
        });

        return { status: true, data: saved };
    }
}
