import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { applyDynamicFilters } from 'src/common/helpers/query.helper';

import { ISFORM3_REQUEST } from 'src/common/Entities/webform/table/ISFORM3_REQUEST.entity';
import { ISFORM3_SCHEDULE } from 'src/common/Entities/webform/table/ISFORM3_SCHEDULE.entity';
import { ISFORM3_PREDRAFT } from 'src/common/Entities/webform/table/ISFORM3_PREDRAFT.entity';
import { ISDEV_REQUEST } from 'src/common/Entities/webform/table/ISDEV_REQUEST.entity';
import { ISDEV_DEVELOPER } from 'src/common/Entities/webform/table/ISDEV_DEVELOPER.entity';
import { FORMMST } from 'src/common/Entities/webform/table/FORMMST.entity';

import { FormCreateService } from 'src/webform/form/create-form.service';
import { FormService } from 'src/webform/form/form.service';
import { FlowService } from 'src/webform/flow/flow.service';
import { DoactionFlowService } from 'src/webform/flow/doaction.service';
import { FormLinkService } from 'src/webform/form-link/form-link.service';
import { FormDto } from 'src/webform/form/dto/form.dto';

import { groupByFormKey, lookupUser, makeFormKey } from '../isform-batch.helper';
import { IsForm3Repository } from './is-form3.repository';
import { AutoCreateIsForm3Dto } from './dto/auto-create-is-form3.dto';
import { SearchIsForm3Dto } from './dto/search-is-form3.dto';
import { UpdateIsForm3Dto } from './dto/update-is-form3.dto';
import { GetPreDraftIsForm3Dto, SavePreDraftIsForm3Dto } from './dto/predraft-is-form3.dto';

@Injectable()
export class IsForm3Service {
    constructor(
        @InjectRepository(ISFORM3_REQUEST, 'mitsuConnection')
        private readonly reqRepo: Repository<ISFORM3_REQUEST>,
        @InjectRepository(ISDEV_REQUEST, 'mitsuConnection')
        private readonly form1Repo: Repository<ISDEV_REQUEST>,
        @InjectRepository(ISDEV_DEVELOPER, 'mitsuConnection')
        private readonly devRepo: Repository<ISDEV_DEVELOPER>,
        @InjectRepository(FORMMST, 'mitsuConnection')
        private readonly formmstRepo: Repository<FORMMST>,
        private readonly repo: IsForm3Repository,
        private readonly formCreateService: FormCreateService,
        private readonly formService: FormService,
        private readonly flowService: FlowService,
        private readonly doactionFlowService: DoactionFlowService,
        private readonly formLinkService: FormLinkService,
    ) {}

    private normalizeTaskProgress(statusRaw?: string, progressRaw?: any): {
        TASK_STATUS: string;
        PROGRESS: number;
    } {
        const validStatuses = ['TODO', 'IN_PROGRESS', 'DONE'];
        let status = String(statusRaw || '').trim().toUpperCase();
        let progress =
            progressRaw !== undefined && progressRaw !== null && String(progressRaw) !== ''
                ? Math.max(0, Math.min(100, Math.round(Number(progressRaw))))
                : NaN;

        if (!validStatuses.includes(status)) {
            status = Number.isNaN(progress)
                ? 'TODO'
                : progress >= 100
                  ? 'DONE'
                  : progress > 0
                    ? 'IN_PROGRESS'
                    : 'TODO';
        }
        if (Number.isNaN(progress)) {
            progress = status === 'DONE' ? 100 : status === 'IN_PROGRESS' ? 50 : 0;
        } else if (status === 'DONE' && progress < 100) {
            progress = 100;
        } else if (status === 'TODO' && progress > 0) {
            progress = 0;
        }
        return { TASK_STATUS: status, PROGRESS: progress };
    }

    private buildFormUrl(baseUrl: string | null, k: FormDto): string {
        const page = baseUrl || 'http://localhost/form/isform/FORM-3/form/main';
        const sep = page.includes('?') ? '&' : '?';
        return `${page}${sep}no=${k.NFRMNO}&orgNo=${k.VORGNO}&y=${k.CYEAR}&y2=${k.CYEAR2}&runNo=${k.NRUNNO}`;
    }

    private async getForm3Master(): Promise<FORMMST> {
        const mst = await this.formmstRepo.findOne({
            where: { VANAME: 'IS-FORM3', CSTATUS: '1' },
        });
        if (!mst) {
            throw new NotFoundException(
                "Form master 'IS-FORM3' not found in WEBFORM.FORMMST",
            );
        }
        return mst;
    }

    private parseDate(val: string | Date | null | undefined, label: string): Date {
        if (!val) {
            throw new BadRequestException(`${label} is required`);
        }
        const d = val instanceof Date ? val : new Date(val);
        if (Number.isNaN(d.getTime())) {
            throw new BadRequestException(`Invalid date for ${label}: ${val}`);
        }
        return d;
    }

    async search(q: SearchIsForm3Dto) {
        const qb = this.reqRepo
            .createQueryBuilder('f3')
            .leftJoinAndSelect('f3.form', 'form')
            .leftJoinAndSelect('form.formmst', 'formmst')
            .leftJoinAndSelect('f3.form1', 'form1')
            .leftJoinAndSelect('form1.form', 'form1Form')
            .leftJoinAndSelect('form1Form.formmst', 'form1Formmst')
            .leftJoinAndSelect('f3.developerAssign', 'developerAssign')
            .orderBy('f3.REF_DEV_SEQ', 'ASC')
            .addOrderBy('f3.NRUNNO', 'ASC');

        if (q && typeof (q as any).flow === 'object') {
            qb.leftJoin('form.flow', 'flow');
        }
        if (q && typeof (q as any).schedules === 'object') {
            qb.leftJoin('f3.schedules', 'schedules');
        }

        await applyDynamicFilters(qb, q, 'f3');
        const rows = await qb.getMany();
        if (rows.length === 0) return rows;

        const form3Keys = rows.map((r) => ({
            NFRMNO: r.NFRMNO,
            VORGNO: r.VORGNO,
            CYEAR: r.CYEAR,
            CYEAR2: r.CYEAR2,
            NRUNNO: r.NRUNNO,
        }));

        const empNos: Array<string | null | undefined> = [];
        for (const r of rows) {
            empNos.push(r.DEV_PIC, r.APPROVER_EMPNO);
        }

        const [flows, schedules, userMap] = await Promise.all([
            this.repo.findFlowsByFormKeys(form3Keys),
            this.repo.findSchedulesByFormKeys(form3Keys),
            this.repo.findUsersByEmpNos(empNos),
        ]);

        const flowsByKey = groupByFormKey(flows);
        const schedulesByKey = groupByFormKey(schedules);

        for (const row of rows as any[]) {
            const key = makeFormKey(row);
            if (row.form) {
                row.form.flow = flowsByKey.get(key) ?? [];
            }
            row.schedules = schedulesByKey.get(key) ?? [];
            row.developerInfo = lookupUser(userMap, row.DEV_PIC);
            row.approverInfo = lookupUser(userMap, row.APPROVER_EMPNO);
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
     * Return active (non-cancelled) IS-FORM3 records for Developer Workload Timeline.
     */
    async getWorkload(q: SearchIsForm3Dto = {}) {
        const rows = await this.search(q);
        return rows
            .filter(
                (item) =>
                    String(item.form?.CST ?? '') !== '3' && Number(item.STATUS ?? 0) !== 3,
            )
            .map((item) => ({
                ...item,
                DEV_NAME: item.developerInfo?.SNAME ?? null,
                PROJECT_TITLE: item.form1?.TITLE ?? item.DEV_TITLE ?? null,
            }));
    }

    /**
     * Auto-create IS-FORM3 draft(s) referencing FORM-1.
     * Creates 1 draft FORM-3 per assigned developer (ISDEV_DEVELOPER) using DEV_PIC as REQBY & INPUTBY.
     * Idempotent: skips any developer row that already has a non-cancelled (CST != '3') FORM-3.
     */
    async autoCreateFromForm1(dto: AutoCreateIsForm3Dto, ip: string) {
        const mst = await this.getForm3Master();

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

        const devWhere: any = { ...form1Key };
        if (dto.REF_DEV_SEQ !== undefined && dto.REF_DEV_SEQ !== null) {
            devWhere.DEV_SEQ = Number(dto.REF_DEV_SEQ);
        }

        const developers = await this.devRepo.find({
            where: devWhere,
            order: { DEV_SEQ: 'ASC' },
        });

        if (!developers.length) {
            throw new BadRequestException('No assigned developers found on reference FORM-1');
        }

        const form1No = await this.formService.getFormno(form1Key).catch(() => '');
        const created: any[] = [];
        const skipped: any[] = [];
        const now = new Date();

        for (const dev of developers) {
            const existingList = await this.repo.findByRefForm1AndDevSeq({
                REF_NFRMNO: form1Key.NFRMNO,
                REF_VORGNO: form1Key.VORGNO,
                REF_CYEAR: form1Key.CYEAR,
                REF_CYEAR2: form1Key.CYEAR2,
                REF_NRUNNO: form1Key.NRUNNO,
                REF_DEV_SEQ: dev.DEV_SEQ,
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
                skipped.push({
                    REF_DEV_SEQ: dev.DEV_SEQ,
                    DEV_PIC: dev.DEV_PIC,
                    formKey: existingKey,
                    formUrl: this.buildFormUrl(mst.VFORMPAGE, existingKey),
                    idempotent: true,
                });
                continue;
            }

            const devPic = String(dev.DEV_PIC || '').trim();
            if (!devPic) {
                continue;
            }

            const createRes: any = await this.formCreateService.create(
                {
                    NFRMNO: mst.NNO,
                    VORGNO: mst.VORGNO,
                    CYEAR: mst.CYEAR,
                    REQBY: devPic,
                    INPUTBY: devPic,
                    REMARK: `Auto-generated from ${form1No || 'FORM-1'} (${dev.DEV_TITLE || ''})`.trim(),
                    DRAFT: '0',
                },
                ip,
            );

            if (!createRes?.status) {
                throw new BadRequestException(
                    createRes?.message?.message ||
                        createRes?.message ||
                        `Failed to create IS-FORM3 draft for developer ${devPic}`,
                );
            }

            const form3Key: FormDto = {
                NFRMNO: Number(createRes.data?.NFRMNO ?? mst.NNO),
                VORGNO: String(createRes.data?.VORGNO ?? mst.VORGNO),
                CYEAR: String(createRes.data?.CYEAR ?? mst.CYEAR),
                CYEAR2: String(createRes.data?.CYEAR2 ?? new Date().getFullYear()),
                NRUNNO: Number(createRes.data?.NRUNNO),
            };

            // Bind designated approver to step CEXTDATA = '01' if provided
            const approverEmpNo = String(dto.APPROVER_EMPNO || dto.CREATED_BY || '').trim();
            if (approverEmpNo) {
                await this.flowService.updateFlow({
                    condition: {
                        ...form3Key,
                        CEXTDATA: '01',
                    },
                    VAPVNO: approverEmpNo,
                });
            }

            const preDraftRows = await this.repo
                .findPreDrafts({
                    REF_NFRMNO: form1Key.NFRMNO,
                    REF_VORGNO: form1Key.VORGNO,
                    REF_CYEAR: form1Key.CYEAR,
                    REF_CYEAR2: form1Key.CYEAR2,
                    REF_NRUNNO: form1Key.NRUNNO,
                    DEV_PIC: devPic,
                })
                .catch(() => []);

            let prePlanStart: Date | null = null;
            let prePlanEnd: Date | null = null;
            let preTotalPlan = 0;
            let preTotalActual = 0;
            const migratedSchedules: Partial<ISFORM3_SCHEDULE>[] = preDraftRows.map(
                (r, idx) => {
                    const start = new Date(r.START_DATE);
                    const end = new Date(r.END_DATE);
                    if (!Number.isNaN(start.getTime()) && (!prePlanStart || start < prePlanStart)) {
                        prePlanStart = start;
                    }
                    if (!Number.isNaN(end.getTime()) && (!prePlanEnd || end > prePlanEnd)) {
                        prePlanEnd = end;
                    }
                    const pHrs = Number(r.PLAN_HOURS || 0);
                    const aHrs = r.ACTUAL_HOURS != null ? Number(r.ACTUAL_HOURS) : 0;
                    preTotalPlan += pHrs;
                    preTotalActual += aHrs;
                    return {
                        ...form3Key,
                        SEQ_NO: idx + 1,
                        START_DATE: start,
                        END_DATE: end,
                        TASK_DETAIL: r.TASK_DETAIL,
                        PLAN_HOURS: pHrs,
                        ACTUAL_HOURS: r.ACTUAL_HOURS != null ? Number(r.ACTUAL_HOURS) : null,
                        ...this.normalizeTaskProgress(r.TASK_STATUS, r.PROGRESS),
                        REMARK: r.REMARK || null,
                    };
                },
            );

            await this.repo.saveRequest({
                ...form3Key,
                REF_NFRMNO: form1Key.NFRMNO,
                REF_VORGNO: form1Key.VORGNO,
                REF_CYEAR: form1Key.CYEAR,
                REF_CYEAR2: form1Key.CYEAR2,
                REF_NRUNNO: form1Key.NRUNNO,
                REF_DEV_SEQ: dev.DEV_SEQ,
                DEV_PIC: devPic,
                APPROVER_EMPNO: approverEmpNo || null,
                DEV_TITLE: dev.DEV_TITLE || form1.TITLE || null,
                PLAN_START_DATE: prePlanStart || dev.DEV_PLANSTART || null,
                PLAN_END_DATE: prePlanEnd || dev.DEV_PLANEND || null,
                TOTAL_PLAN_HOURS: Number(preTotalPlan.toFixed(2)),
                TOTAL_ACTUAL_HOURS: Number(preTotalActual.toFixed(2)),
                STATUS: 0,
                REMARK: null,
                CREATED_BY: dto.CREATED_BY || approverEmpNo || devPic,
                CREATED_AT: now,
                UPDATED_BY: dto.CREATED_BY || approverEmpNo || devPic,
                UPDATED_AT: now,
            });

            if (migratedSchedules.length > 0) {
                await this.repo.saveSchedules(migratedSchedules);
            }

            if (form1No) {
                const form3No = await this.formService.getFormno(form3Key).catch(() => '');
                if (form3No) {
                    await this.formLinkService.create({
                        VFORM1: form1No,
                        VFORM2: form3No,
                    });
                }
            }

            created.push({
                REF_DEV_SEQ: dev.DEV_SEQ,
                DEV_PIC: devPic,
                formKey: form3Key,
                formUrl: this.buildFormUrl(mst.VFORMPAGE, form3Key),
            });
        }

        return {
            status: true,
            createdCount: created.length,
            skippedCount: skipped.length,
            created,
            skipped,
        };
    }

    /**
     * Update schedule rows (date range + hours + task detail) on IS-FORM3.
     * Supports saving as Draft (DRAFT = '0') or submitting into approval flow.
     */
    async update(ip: string, dto: UpdateIsForm3Dto) {
        const formKey: FormDto = {
            NFRMNO: Number(dto.NFRMNO),
            VORGNO: dto.VORGNO,
            CYEAR: dto.CYEAR,
            CYEAR2: dto.CYEAR2,
            NRUNNO: Number(dto.NRUNNO),
        };

        const existing = await this.repo.findRequestOne(formKey);
        if (!existing) {
            throw new NotFoundException('IS-FORM3 record not found');
        }

        const isDraft = dto.DRAFT === '0';
        const schedules = Array.isArray(dto.schedules) ? dto.schedules : [];

        if (!isDraft && schedules.length === 0) {
            throw new BadRequestException(
                'At least one schedule item is required before submitting',
            );
        }

        let totalPlanHours = 0;
        let totalActualHours = 0;
        let minStart: Date | null = null;
        let maxEnd: Date | null = null;

        const scheduleEntities: Partial<ISFORM3_SCHEDULE>[] = schedules.map((item, idx) => {
            const startDate = this.parseDate(item.START_DATE, `schedules[${idx}].START_DATE`);
            const endDate = this.parseDate(item.END_DATE, `schedules[${idx}].END_DATE`);
            if (endDate.getTime() < startDate.getTime()) {
                throw new BadRequestException(
                    `Schedule row #${idx + 1}: END_DATE cannot be earlier than START_DATE`,
                );
            }

            const planHours = Number(item.PLAN_HOURS ?? 0);
            if (!Number.isFinite(planHours) || planHours <= 0) {
                throw new BadRequestException(
                    `Schedule row #${idx + 1}: PLAN_HOURS must be greater than 0`,
                );
            }

            const actualHours =
                item.ACTUAL_HOURS !== undefined &&
                item.ACTUAL_HOURS !== null &&
                String(item.ACTUAL_HOURS) !== ''
                    ? Number(item.ACTUAL_HOURS)
                    : null;

            totalPlanHours += planHours;
            if (actualHours !== null && Number.isFinite(actualHours)) {
                totalActualHours += actualHours;
            }

            if (!minStart || startDate.getTime() < minStart.getTime()) {
                minStart = startDate;
            }
            if (!maxEnd || endDate.getTime() > maxEnd.getTime()) {
                maxEnd = endDate;
            }

            return {
                ...formKey,
                SEQ_NO: idx + 1,
                START_DATE: startDate,
                END_DATE: endDate,
                TASK_DETAIL: String(item.TASK_DETAIL || '').trim(),
                PLAN_HOURS: Number(planHours.toFixed(2)),
                ACTUAL_HOURS: actualHours !== null ? Number(actualHours.toFixed(2)) : null,
                ...this.normalizeTaskProgress(item.TASK_STATUS, item.PROGRESS),
                REMARK: item.REMARK ? String(item.REMARK).trim() : null,
            };
        });

        await this.repo.deleteSchedules(formKey);
        if (scheduleEntities.length > 0) {
            await this.repo.saveSchedules(scheduleEntities);
        }

        const actor = String(dto.EMPNO || existing.APPROVER_EMPNO || existing.DEV_PIC).trim();

        await this.repo.saveRequest({
            ...existing,
            ...(dto.DEV_TITLE !== undefined && { DEV_TITLE: dto.DEV_TITLE }),
            ...(dto.APPROVER_EMPNO !== undefined && { APPROVER_EMPNO: dto.APPROVER_EMPNO }),
            ...(dto.REMARK !== undefined && { REMARK: dto.REMARK }),
            PLAN_START_DATE: minStart ?? existing.PLAN_START_DATE,
            PLAN_END_DATE: maxEnd ?? existing.PLAN_END_DATE,
            TOTAL_PLAN_HOURS: Number(totalPlanHours.toFixed(2)),
            TOTAL_ACTUAL_HOURS: Number(totalActualHours.toFixed(2)),
            STATUS: isDraft ? 0 : 1,
            UPDATED_BY: actor,
            UPDATED_AT: new Date(),
        });

        if (!isDraft) {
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
                    actionResult?.message || 'Failed to submit IS-FORM3 to approval flow',
                );
            }
        }

        const updated = await this.search(formKey);
        return updated.length > 0 ? updated[0] : formKey;
    }

    async getPreDraft(dto: GetPreDraftIsForm3Dto) {
        const where: Record<string, any> = {};
        if (dto.REF_NFRMNO !== undefined && dto.REF_NFRMNO !== null && String(dto.REF_NFRMNO) !== '') {
            where.REF_NFRMNO = Number(dto.REF_NFRMNO);
        }
        if (dto.REF_VORGNO) where.REF_VORGNO = String(dto.REF_VORGNO).trim();
        if (dto.REF_CYEAR) where.REF_CYEAR = String(dto.REF_CYEAR).trim();
        if (dto.REF_CYEAR2) where.REF_CYEAR2 = String(dto.REF_CYEAR2).trim();
        if (dto.REF_NRUNNO !== undefined && dto.REF_NRUNNO !== null && String(dto.REF_NRUNNO) !== '') {
            where.REF_NRUNNO = Number(dto.REF_NRUNNO);
        }
        if (dto.DEV_PIC) {
            where.DEV_PIC = String(dto.DEV_PIC).trim();
        }
        const rows = await this.repo.findPreDrafts(where);
        return { status: true, data: rows };
    }

    async savePreDraft(dto: SavePreDraftIsForm3Dto) {
        const refKey = {
            REF_NFRMNO: Number(dto.REF_NFRMNO),
            REF_VORGNO: String(dto.REF_VORGNO).trim(),
            REF_CYEAR: String(dto.REF_CYEAR).trim(),
            REF_CYEAR2: String(dto.REF_CYEAR2).trim(),
            REF_NRUNNO: Number(dto.REF_NRUNNO),
            DEV_PIC: String(dto.DEV_PIC).trim(),
        };
        const actor = String(dto.EMPNO || refKey.DEV_PIC).trim();
        const now = new Date();
        const schedules = Array.isArray(dto.schedules) ? dto.schedules : [];

        const entities: Partial<ISFORM3_PREDRAFT>[] = schedules.map((item, idx) => {
            const start = new Date(item.START_DATE);
            const end = new Date(item.END_DATE);
            if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
                throw new BadRequestException(`Row ${idx + 1}: Invalid START_DATE or END_DATE`);
            }
            if (end < start) {
                throw new BadRequestException(`Row ${idx + 1}: END_DATE must be on or after START_DATE`);
            }
            return {
                ...refKey,
                SEQ_NO: idx + 1,
                START_DATE: start,
                END_DATE: end,
                TASK_DETAIL: String(item.TASK_DETAIL || '').trim(),
                PLAN_HOURS: Number(item.PLAN_HOURS || 0),
                ACTUAL_HOURS:
                    item.ACTUAL_HOURS !== undefined && item.ACTUAL_HOURS !== null
                        ? Number(item.ACTUAL_HOURS)
                        : null,
                ...this.normalizeTaskProgress(item.TASK_STATUS, item.PROGRESS),
                REMARK: item.REMARK ? String(item.REMARK).trim() : null,
                CREATED_BY: actor,
                CREATED_AT: now,
                UPDATED_BY: actor,
                UPDATED_AT: now,
            };
        });

        await this.repo.deletePreDrafts(refKey);
        const saved = entities.length > 0 ? await this.repo.savePreDrafts(entities) : [];
        return { status: true, data: saved };
    }

    /**
     * Update task progress (TASK_STATUS, PROGRESS, ACTUAL_HOURS, REMARK) on an existing FORM-3
     * without re-triggering Webflow approval. Works both in Draft and Submitted states.
     */
    async updateProgress(dto: UpdateIsForm3Dto) {
        const formKey: FormDto = {
            NFRMNO: Number(dto.NFRMNO),
            VORGNO: dto.VORGNO,
            CYEAR: dto.CYEAR,
            CYEAR2: dto.CYEAR2,
            NRUNNO: Number(dto.NRUNNO),
        };
        const existing = await this.repo.findRequestOne(formKey);
        if (!existing) {
            throw new NotFoundException('IS-FORM3 record not found');
        }

        const currentRows = await this.repo.findRequestWithSchedules(formKey);

        const existingSchedules = currentRows?.schedules || [];
        const incoming = Array.isArray(dto.schedules) ? dto.schedules : [];
        const bySeq = new Map(incoming.map((r, i) => [Number(r.SEQ_NO ?? i + 1), r]));

        let totalActual = 0;
        const updatedRows: Partial<ISFORM3_SCHEDULE>[] = existingSchedules.map((row) => {
            const patch = bySeq.get(Number(row.SEQ_NO));
            const actual =
                patch && patch.ACTUAL_HOURS !== undefined && patch.ACTUAL_HOURS !== null && String(patch.ACTUAL_HOURS) !== ''
                    ? Number(patch.ACTUAL_HOURS)
                    : row.ACTUAL_HOURS != null
                      ? Number(row.ACTUAL_HOURS)
                      : null;
            if (actual !== null && Number.isFinite(actual)) {
                totalActual += actual;
            }
            const tp = patch
                ? this.normalizeTaskProgress(patch.TASK_STATUS, patch.PROGRESS)
                : this.normalizeTaskProgress(row.TASK_STATUS, row.PROGRESS);
            return {
                ...formKey,
                SEQ_NO: row.SEQ_NO,
                START_DATE: row.START_DATE,
                END_DATE: row.END_DATE,
                TASK_DETAIL: row.TASK_DETAIL,
                PLAN_HOURS: Number(row.PLAN_HOURS || 0),
                ACTUAL_HOURS: actual !== null ? Number(actual.toFixed(2)) : null,
                ...tp,
                REMARK:
                    patch && patch.REMARK !== undefined
                        ? String(patch.REMARK || '').trim() || null
                        : row.REMARK,
            };
        });

        if (updatedRows.length > 0) {
            await this.repo.saveSchedules(updatedRows);
        }

        const actor = String(dto.EMPNO || existing.DEV_PIC).trim();
        await this.repo.saveRequest({
            ...existing,
            TOTAL_ACTUAL_HOURS: Number(totalActual.toFixed(2)),
            UPDATED_BY: actor,
            UPDATED_AT: new Date(),
        });

        const rows = await this.search(formKey);
        return { status: true, data: rows[0] || null };
    }
}
