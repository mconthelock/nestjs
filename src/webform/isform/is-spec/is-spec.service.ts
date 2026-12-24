import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { applyDynamicFilters } from 'src/common/helpers/query.helper';

import { ISSPEC_REQUEST } from 'src/common/Entities/webform/table/ISSPEC_REQUEST.entity';
import { FORMMST } from 'src/common/Entities/webform/table/FORMMST.entity';

import { FormCreateService } from 'src/webform/form/create-form.service';
import { FormService } from 'src/webform/form/form.service';
import { FlowService } from 'src/webform/flow/flow.service';
import { FormLinkService } from 'src/webform/form-link/form-link.service';
import { HandleFileFormService } from 'src/webform/handle-file-form/handle-file-form.service';
import { FormDto } from 'src/webform/form/dto/form.dto';
import { ProgramService } from 'src/docinv/program/program.service';

import { groupByFormKey, lookupUser, makeFormKey } from '../isform-batch.helper';
import { IsSpecRepository } from './is-spec.repository';
import { CreateIsSpecDto } from './dto/create-is-spec.dto';
import { SearchIsSpecDto } from './dto/search-is-spec.dto';

@Injectable()
export class IsSpecService {
    constructor(
        @InjectRepository(ISSPEC_REQUEST, 'mitsuConnection')
        private readonly reqRepo: Repository<ISSPEC_REQUEST>,
        private readonly repo: IsSpecRepository,
        private readonly formCreateService: FormCreateService,
        private readonly formService: FormService,
        private readonly flowService: FlowService,
        private readonly formLinkService: FormLinkService,
        private readonly fileService: HandleFileFormService,
        private readonly programService: ProgramService,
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

    private async resolveFormMaster(dto: CreateIsSpecDto): Promise<FORMMST> {
        if (dto.NFRMNO && dto.VORGNO && dto.CYEAR) {
            const byKey = await this.repo.findFormMasterByKey(
                Number(dto.NFRMNO),
                String(dto.VORGNO).trim(),
                String(dto.CYEAR).trim(),
            );
            if (byKey) return byKey;
        }

        const byVaname = await this.repo.findFormMasterByVaname('IS-SPEC');
        if (!byVaname) {
            throw new NotFoundException(
                "Form master 'IS-SPEC' not found in WEBFORM.FORMMST",
            );
        }
        return byVaname;
    }

    /**
     * Create IS-SPEC document + Webflow approval flow + attachments + FORM_LINK.
     * Supports both Draft (DRAFT = '0' | '1') and direct Submit into approval flow.
     */
    async create(ip: string, dto: CreateIsSpecDto, files?: Express.Multer.File[]) {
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
        const reviewer = String(dto.REVIEWER || form1.REQ_PIC || '').trim();
        let specTitle = String(dto.SPEC_TITLE || '').trim();

        if (!reqBy || !inputBy) {
            throw new BadRequestException('REQBY / INPUTBY is required to create IS-SPEC');
        }

        if (!isDraft) {
            if (!specTitle) {
                throw new BadRequestException('กรุณาระบุ Specification Title ก่อนส่งอนุมัติ');
            }
            if (!reviewer) {
                throw new BadRequestException('กรุณาระบุ Requester / Reviewer ก่อนส่งอนุมัติ');
            }
        } else if (!specTitle) {
            specTitle = String(form1.TITLE || 'Specification Draft').trim();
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

        const rawModuleId = this.toNullableString(dto.MODULE_ID);
        const parsedModuleId =
            rawModuleId && /^\d+$/.test(rawModuleId) ? Number(rawModuleId) : null;

        // Pre-validate IN_REVIEW block BEFORE creating a Webflow form/running number
        if (parsedModuleId !== null) {
            const revState = await this.programService.getModuleRevisions(parsedModuleId);
            if (revState.IS_BLOCKED && revState.IN_REVIEW_REV) {
                const blk = revState.IN_REVIEW_REV;
                const formLabel = blk.FORM_NO ? ` (${blk.FORM_NO})` : '';
                throw new BadRequestException(
                    `Module "${revState.module?.MODULE_NAME || parsedModuleId}" มี Revision ${blk.REV_NO}${formLabel} รออนุมัติอยู่ ไม่สามารถเปิด Revision ซ้อนได้จนกว่าใบงานเดิมจะเสร็จสิ้น`,
                );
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
                    'Failed to create IS-SPEC form and approval flow',
            );
        }

        const formKey: FormDto = {
            NFRMNO: Number(createRes.data?.NFRMNO ?? mst.NNO),
            VORGNO: String(createRes.data?.VORGNO ?? mst.VORGNO),
            CYEAR: String(createRes.data?.CYEAR ?? mst.CYEAR),
            CYEAR2: String(createRes.data?.CYEAR2 ?? new Date().getFullYear()),
            NRUNNO: Number(createRes.data?.NRUNNO),
        };

        // Bind Reviewer on IS-SPEC FLOWMST reviewer step (CSTEPNO = '19', CEXTDATA = '10')
        if (reviewer) {
            const stepUpdate = await this.flowService.updateFlow({
                condition: { ...formKey, CSTEPNO: '19' },
                VAPVNO: reviewer,
            });
            if (!stepUpdate?.status) {
                await this.flowService.updateFlow({
                    condition: { ...formKey, CEXTDATA: '10' },
                    VAPVNO: reviewer,
                });
            }
        }

        const hasF3Key = Boolean(dto.F3_NFRMNO && dto.F3_VORGNO && dto.F3_CYEAR && dto.F3_CYEAR2 && dto.F3_NRUNNO);
        const now = new Date();

        let resolvedProgramId = this.toNullableString(dto.PROGRAM_ID);
        let resolvedProgramName = this.toNullableString(dto.PROGRAM_NAME);
        let resolvedModuleId = rawModuleId;
        let resolvedModuleName = this.toNullableString(dto.MODULE_NAME);
        let resolvedModuleRev = this.toNullableString(dto.MODULE_REV);

        if (parsedModuleId !== null) {
            const revRes = await this.programService.createRevisionForSpec({
                moduleId: parsedModuleId,
                revMessage: dto.REV_MESSAGE,
                formKey,
                draft: isDraft,
                actor: inputBy,
            });
            resolvedModuleRev = revRes.revision.REV_NO;
            resolvedModuleId = String(revRes.module.MODULE_ID);
            resolvedModuleName = revRes.module.MODULE_NAME;
            if (revRes.program) {
                resolvedProgramId = String(revRes.program.PROGRAM_ID);
                resolvedProgramName = revRes.program.PROGRAM_CODE
                    ? `${revRes.program.PROGRAM_CODE} : ${revRes.program.PROGRAM_NAME}`
                    : revRes.program.PROGRAM_NAME;
            }
        }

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
            REVIEWER: reviewer || null,
            SPEC_TITLE: specTitle,
            DEV_TYPE: String(dto.DEV_TYPE || '1').trim(),
            DIV_CODE: this.toNullableString(dto.DIV_CODE),
            PROGRAM_ID: resolvedProgramId,
            PROGRAM_NAME: resolvedProgramName,
            MODULE_ID: resolvedModuleId,
            MODULE_NAME: resolvedModuleName,
            MODULE_REV: resolvedModuleRev,
            REV_MESSAGE: this.toNullableString(dto.REV_MESSAGE),
            REMARK: this.toNullableString(dto.REMARK),
            CREATED_BY: inputBy,
            CREATED_AT: now,
            UPDATED_BY: inputBy,
            UPDATED_AT: now,
        });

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

        const [form1No, specFormNo] = await Promise.all([
            this.formService.getFormno(form1Key).catch(() => ''),
            this.formService.getFormno(formKey).catch(() => ''),
        ]);

        if (form1No && specFormNo) {
            await this.formLinkService.create({
                VFORM1: form1No,
                VFORM2: specFormNo,
            });
        }

        const created = await this.search(formKey);
        return {
            status: true,
            draft: isDraft,
            formKey,
            formNo: specFormNo || null,
            formUrl: this.buildFormUrl(mst.VFORMPAGE, formKey),
            data: created[0] || saved,
        };
    }

    async search(q: SearchIsSpecDto) {
        const qb = this.reqRepo
            .createQueryBuilder('spec')
            .leftJoinAndSelect('spec.form', 'form')
            .leftJoinAndSelect('form.formmst', 'formmst')
            .leftJoinAndSelect('spec.form1', 'form1')
            .leftJoinAndSelect('form1.form', 'form1Form')
            .leftJoinAndSelect('form1Form.formmst', 'form1Formmst')
            .orderBy('spec.NRUNNO', 'DESC');

        await applyDynamicFilters(qb, q, 'spec');
        const rows = await qb.getMany();
        if (rows.length === 0) return rows;

        const formKeys = rows.map((r) => ({
            NFRMNO: r.NFRMNO,
            VORGNO: r.VORGNO,
            CYEAR: r.CYEAR,
            CYEAR2: r.CYEAR2,
            NRUNNO: r.NRUNNO,
        }));

        const [flows, files] = await Promise.all([
            this.repo.findFlowsByFormKeys(formKeys),
            this.repo.findFilesByFormKeys(formKeys),
        ]);

        const empNos: Array<string | null | undefined> = [];
        for (const r of rows) {
            empNos.push(r.DEV_PIC, r.REVIEWER);
        }
        const userMap = await this.repo.findUsersByEmpNos(empNos);

        const flowsByKey = groupByFormKey(flows);
        const filesByKey = groupByFormKey(files);

        for (const row of rows as any[]) {
            const key = makeFormKey(row);
            if (row.form) {
                row.form.flow = flowsByKey.get(key) ?? [];
            }
            row.files = filesByKey.get(key) ?? [];
            row.devInfo = lookupUser(userMap, row.DEV_PIC);
            row.reviewerInfo = lookupUser(userMap, row.REVIEWER);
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
}
