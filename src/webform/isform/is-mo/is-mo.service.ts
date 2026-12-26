import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { FormCreateService } from 'src/webform/form/create-form.service';
import { DoactionFlowService } from 'src/webform/flow/doaction.service';
import { FlowService } from 'src/webform/flow/flow.service';
import { HandleFileFormService } from 'src/webform/handle-file-form/handle-file-form.service';
import { FormDto } from 'src/webform/form/dto/form.dto';
import { ISMO_REQUEST } from 'src/common/Entities/webform/table/ISMO_REQUEST.entity';
import { groupByFormKey, lookupUser, makeFormKey } from '../isform-batch.helper';
import { ComputerListItem, IsMoRepository } from './is-mo.repository';
import { CreateIsMoDto } from './dto/create-is-mo.dto';
import { SearchIsMoDto } from './dto/search-is-mo.dto';
import { UpdateSupportIsMoDto } from './dto/update-support-is-mo.dto';
import { AssignPlanIsMoDto } from './dto/assign-plan-is-mo.dto';

@Injectable()
export class IsMoService {
    constructor(
        private readonly repo: IsMoRepository,
        private readonly formCreateService: FormCreateService,
        private readonly doactionFlowService: DoactionFlowService,
        private readonly flowService: FlowService,
        private readonly fileService: HandleFileFormService,
    ) {}

    async getComputers(search?: string): Promise<ComputerListItem[]> {
        try {
            const rows = await this.repo.findComputers(search);
            return Array.isArray(rows) ? rows : [];
        } catch (error) {
            console.error('Failed to query SWRULE.pcdetail:', error?.message || error);
            return [];
        }
    }

    async search(q: SearchIsMoDto) {
        const rows = await this.repo.searchRequests(q);
        if (rows.length === 0) return rows;

        const formKeys = rows.map((r) => ({
            NFRMNO: r.NFRMNO,
            VORGNO: r.VORGNO,
            CYEAR: r.CYEAR,
            CYEAR2: r.CYEAR2,
            NRUNNO: r.NRUNNO,
        }));

        const [files, flows] = await Promise.all([
            this.repo.findFilesByFormKeys(formKeys),
            this.repo.findFlowsByFormKeys(formKeys),
        ]);

        const supportEmpNos = rows
            .map((r) => r.SUPPORT_PIC)
            .filter((emp): emp is string => Boolean(emp && emp.trim()));
        const userMap = supportEmpNos.length
            ? await this.repo.findUsersByEmpNos(supportEmpNos)
            : new Map();

        const filesByKey = groupByFormKey(files);
        const flowsByKey = groupByFormKey(flows);

        for (const row of rows as any[]) {
            const key = makeFormKey(row);
            row.files = filesByKey.get(key) ?? [];
            row.supportUser = row.SUPPORT_PIC ? lookupUser(userMap, row.SUPPORT_PIC) : null;
            if (row.form) {
                row.form.flow = flowsByKey.get(key) ?? [];
            }
        }

        return rows;
    }

    private buildRequestEntityData(form: FormDto, dto: CreateIsMoDto): Partial<ISMO_REQUEST> {
        const isDraft = String(dto.DRAFT ?? '') === '1';
        const reqType = Number(dto.REQ_TYPE);
        const isSoftwareInstall = reqType === 3;

        return {
            ...form,
            REQ_TYPE: reqType,
            PRIORITY: Number(dto.PRIORITY || 1),
            STATUS: isDraft ? 0 : Number(dto.STATUS ?? 1),
            TITLE: String(dto.TITLE ?? '').trim(),
            DETAIL: dto.DETAIL !== undefined ? String(dto.DETAIL).trim() : null,
            COMPUTER_NAME: String(dto.COMPUTER_NAME ?? '').trim(),
            COMPUTER_UID: dto.COMPUTER_UID ? String(dto.COMPUTER_UID).trim() : null,
            LOCATION: String(dto.LOCATION ?? '').trim(),
            CONTACT_TEL: dto.CONTACT_TEL ? String(dto.CONTACT_TEL).trim() : null,
            EXPECTED_DATE: dto.EXPECTED_DATE ?? null,
            REQ_ORG: dto.REQ_ORG ? String(dto.REQ_ORG).trim() : null,
            REQ_PIC: String(dto.REQ_PIC || dto.REQBY || dto.INPUTBY || '').trim() || null,
            REQ_DATE: dto.REQ_DATE ?? new Date(),
            SW_NAME: isSoftwareInstall && dto.SW_NAME ? String(dto.SW_NAME).trim() : null,
            SW_VERSION: isSoftwareInstall && dto.SW_VERSION ? String(dto.SW_VERSION).trim() : null,
            SW_REASON: isSoftwareInstall && dto.SW_REASON ? String(dto.SW_REASON).trim() : null,
        };
    }

    async create(ip: string, dto: CreateIsMoDto, files?: Express.Multer.File[]) {
        try {
            const { REQBY, INPUTBY, DRAFT, REMARK, VREMARK } = dto;
            const createForm = await this.formCreateService.create(
                {
                    NFRMNO: dto.NFRMNO,
                    VORGNO: dto.VORGNO,
                    CYEAR: dto.CYEAR,
                    REQBY,
                    INPUTBY,
                    REMARK: REMARK ?? VREMARK,
                    ...(DRAFT !== undefined && { DRAFT }),
                },
                ip,
            );

            if (!createForm.status) {
                throw new Error(createForm.message?.message || 'Failed to create Webflow form');
            }

            const form: FormDto = {
                NFRMNO: createForm.data.NFRMNO,
                VORGNO: createForm.data.VORGNO,
                CYEAR: createForm.data.CYEAR,
                CYEAR2: createForm.data.CYEAR2,
                NRUNNO: createForm.data.NRUNNO,
            };

            await this.repo.saveRequest(this.buildRequestEntityData(form, dto));

            if (files && files.length > 0) {
                await this.fileService.insertFiles(
                    {
                        ...form,
                        FORM_TYPE: 'IS',
                        FILE_CODE: 'FILE',
                        CREATEBY: INPUTBY,
                    },
                    files,
                );
            }

            const result = await this.search(form);
            return result.length > 0 ? result : [form];
        } catch (error) {
            throw new Error('Request IS-MO Form Error: ' + error.message);
        }
    }

    async update(ip: string, dto: CreateIsMoDto, files?: Express.Multer.File[]) {
        try {
            if (!dto.CYEAR2 || !dto.NRUNNO) {
                throw new BadRequestException('CYEAR2 and NRUNNO are required to update draft form');
            }

            const { REQBY, INPUTBY, DRAFT, REMARK, VREMARK } = dto;
            const form: FormDto = {
                NFRMNO: Number(dto.NFRMNO),
                VORGNO: String(dto.VORGNO).trim(),
                CYEAR: String(dto.CYEAR).trim(),
                CYEAR2: String(dto.CYEAR2).trim(),
                NRUNNO: Number(dto.NRUNNO),
            };

            await this.repo.saveRequest(this.buildRequestEntityData(form, dto));

            if (dto.DELETE_FILES && dto.DELETE_FILES.length > 0) {
                await this.fileService.deleteFileByIds(
                    { ...form, FORM_TYPE: 'IS' },
                    dto.DELETE_FILES,
                );
            }

            if (files && files.length > 0) {
                await this.fileService.insertFiles(
                    {
                        ...form,
                        FORM_TYPE: 'IS',
                        FILE_CODE: 'FILE',
                        CREATEBY: INPUTBY,
                    },
                    files,
                );
            }

            if (String(DRAFT ?? '') !== '1') {
                const actionResult = await this.doactionFlowService.doAction(
                    {
                        ...form,
                        ACTION: 'approve',
                        EMPNO: REQBY || INPUTBY,
                        REMARK: REMARK ?? VREMARK ?? '',
                    },
                    ip,
                );
                if (!actionResult.status) {
                    throw new Error(actionResult.message);
                }
            }

            const result = await this.search(form);
            return result.length > 0 ? result : [form];
        } catch (error) {
            if (error instanceof BadRequestException) throw error;
            throw new Error('Update IS-MO Form Error: ' + error.message);
        }
    }

    async updatePlan(dto: AssignPlanIsMoDto) {
        const workerPic = String(dto.SUPPORT_PIC ?? '').trim();
        if (!workerPic) {
            throw new BadRequestException('กรุณาระบุชื่อผู้ปฏิบัติงาน (SUPPORT_PIC)');
        }

        const planHours = Number(dto.PLAN_HOURS);
        if (!Number.isFinite(planHours) || planHours <= 0) {
            throw new BadRequestException('จำนวนชั่วโมงทำงานต้องมากกว่า 0');
        }

        if (!dto.PLAN_START_DATE || !dto.PLAN_END_DATE) {
            throw new BadRequestException('กรุณาระบุแผนเริ่มงานและแผนจบงาน');
        }

        if (dto.PLAN_END_DATE.getTime() < dto.PLAN_START_DATE.getTime()) {
            throw new BadRequestException('แผนจบงานต้องไม่น้อยกว่าแผนเริ่มงาน');
        }

        const formKey: FormDto = {
            NFRMNO: Number(dto.NFRMNO),
            VORGNO: String(dto.VORGNO).trim(),
            CYEAR: String(dto.CYEAR).trim(),
            CYEAR2: String(dto.CYEAR2).trim(),
            NRUNNO: Number(dto.NRUNNO),
        };

        const existing = await this.repo.findOneRequest(formKey);
        if (!existing) {
            throw new NotFoundException('IS-MO request not found');
        }

        await this.repo.saveRequest({
            ...existing,
            SUPPORT_PIC: workerPic,
            PLAN_START_DATE: dto.PLAN_START_DATE,
            PLAN_END_DATE: dto.PLAN_END_DATE,
            PLAN_HOURS: planHours,
            SUPPORT_UPDATED_BY: dto.SUPPORT_UPDATED_BY
                ? String(dto.SUPPORT_UPDATED_BY).trim()
                : existing.SUPPORT_UPDATED_BY,
            SUPPORT_UPDATED_AT: new Date(),
        });

        await this.flowService.updateFlow({
            condition: {
                ...formKey,
                CEXTDATA: '02',
            },
            VAPVNO: workerPic,
        });

        const updated = await this.search(formKey);
        return {
            status: true,
            message: 'Assignment & schedule saved successfully',
            data: updated[0] ?? null,
        };
    }

    async updateSupport(dto: UpdateSupportIsMoDto) {
        const formKey: FormDto = {
            NFRMNO: Number(dto.NFRMNO),
            VORGNO: String(dto.VORGNO).trim(),
            CYEAR: String(dto.CYEAR).trim(),
            CYEAR2: String(dto.CYEAR2).trim(),
            NRUNNO: Number(dto.NRUNNO),
        };

        const existing = await this.repo.findOneRequest(formKey);
        if (!existing) {
            throw new NotFoundException('IS-MO request not found');
        }

        const supportStatus =
            dto.SUPPORT_STATUS !== undefined ? Number(dto.SUPPORT_STATUS) : existing.SUPPORT_STATUS;

        let nextStatus = existing.STATUS;
        if (supportStatus === 2 || supportStatus === 4) {
            nextStatus = 2; // In Progress
        } else if (supportStatus === 3) {
            nextStatus = 3; // Completed
        }

        await this.repo.saveRequest({
            ...existing,
            STATUS: nextStatus,
            SUPPORT_PIC:
                dto.SUPPORT_PIC !== undefined
                    ? String(dto.SUPPORT_PIC).trim() || null
                    : existing.SUPPORT_PIC,
            SUPPORT_STATUS: supportStatus ?? null,
            ROOT_CAUSE:
                dto.ROOT_CAUSE !== undefined
                    ? String(dto.ROOT_CAUSE).trim() || null
                    : existing.ROOT_CAUSE,
            ACTION_TAKEN:
                dto.ACTION_TAKEN !== undefined
                    ? String(dto.ACTION_TAKEN).trim() || null
                    : existing.ACTION_TAKEN,
            ACTUAL_START_DATE:
                dto.ACTUAL_START_DATE !== undefined
                    ? dto.ACTUAL_START_DATE
                    : existing.ACTUAL_START_DATE,
            ACTUAL_END_DATE:
                dto.ACTUAL_END_DATE !== undefined ? dto.ACTUAL_END_DATE : existing.ACTUAL_END_DATE,
            PLAN_HOURS:
                dto.PLAN_HOURS !== undefined
                    ? Number(Number(dto.PLAN_HOURS).toFixed(2))
                    : existing.PLAN_HOURS,
            ACTUAL_HOURS:
                dto.ACTUAL_HOURS !== undefined
                    ? Number(Number(dto.ACTUAL_HOURS).toFixed(2))
                    : existing.ACTUAL_HOURS,
            SUPPORT_UPDATED_BY: dto.SUPPORT_UPDATED_BY
                ? String(dto.SUPPORT_UPDATED_BY).trim()
                : existing.SUPPORT_UPDATED_BY,
            SUPPORT_UPDATED_AT: new Date(),
        });

        const updated = await this.search(formKey);
        return {
            status: true,
            message: 'Support action saved successfully',
            data: updated[0] ?? null,
        };
    }
}
