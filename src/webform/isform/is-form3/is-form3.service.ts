import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { applyDynamicFilters } from 'src/common/helpers/query.helper';

import { ISFORM3_REQUEST } from 'src/common/Entities/webform/table/ISFORM3_REQUEST.entity';
import { ISFORM3_SCHEDULE } from 'src/common/Entities/webform/table/ISFORM3_SCHEDULE.entity';
import { ISDEV_REQUEST } from 'src/common/Entities/webform/table/ISDEV_REQUEST.entity';
import { ISDEV_DEVELOPER } from 'src/common/Entities/webform/table/ISDEV_DEVELOPER.entity';
import { FORMMST } from 'src/common/Entities/webform/table/FORMMST.entity';

import { FormCreateService } from 'src/webform/form/create-form.service';
import { FormService } from 'src/webform/form/form.service';
import { FlowService } from 'src/webform/flow/flow.service';
import { DoactionFlowService } from 'src/webform/flow/doaction.service';
import { FormLinkService } from 'src/webform/form-link/form-link.service';
import { FormDto } from 'src/webform/form/dto/form.dto';

import { IsForm3Repository } from './is-form3.repository';
import { AutoCreateIsForm3Dto } from './dto/auto-create-is-form3.dto';
import { SearchIsForm3Dto } from './dto/search-is-form3.dto';
import { UpdateIsForm3Dto } from './dto/update-is-form3.dto';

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
            .leftJoinAndSelect('form.flow', 'flow')
            .leftJoinAndSelect('f3.form1', 'form1')
            .leftJoinAndSelect('form1.form', 'form1Form')
            .leftJoinAndSelect('form1Form.formmst', 'form1Formmst')
            .leftJoinAndSelect('f3.developerAssign', 'developerAssign')
            .leftJoinAndSelect('f3.developerInfo', 'developerInfo')
            .leftJoinAndSelect('f3.approverInfo', 'approverInfo')
            .leftJoinAndSelect('f3.schedules', 'schedules')
            .orderBy('f3.REF_DEV_SEQ', 'ASC')
            .addOrderBy('f3.NRUNNO', 'ASC')
            .addOrderBy('schedules.SEQ_NO', 'ASC');

        await applyDynamicFilters(qb, q, 'f3');
        return await qb.getMany();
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
                PLAN_START_DATE: dev.DEV_PLANSTART || null,
                PLAN_END_DATE: dev.DEV_PLANEND || null,
                TOTAL_PLAN_HOURS: 0,
                TOTAL_ACTUAL_HOURS: 0,
                STATUS: 0,
                REMARK: null,
                CREATED_BY: dto.CREATED_BY || approverEmpNo || devPic,
                CREATED_AT: now,
                UPDATED_BY: dto.CREATED_BY || approverEmpNo || devPic,
                UPDATED_AT: now,
            });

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
}
