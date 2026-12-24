import {
    BadRequestException,
    ForbiddenException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { applyDynamicFilters } from 'src/common/helpers/query.helper';

import { DoactionFlowService } from 'src/webform/flow/doaction.service';
import { HandleFileFormService } from 'src/webform/handle-file-form/handle-file-form.service';
import { FormCreateService } from 'src/webform/form/create-form.service';
import { FlowService } from 'src/webform/flow/flow.service';
import { UsersService } from 'src/amec/users/users.service';

import { ISDEV_DEVELOPER } from 'src/common/Entities/webform/table/ISDEV_DEVELOPER.entity';
import { ISDEV_REQUEST } from 'src/common/Entities/webform/table/ISDEV_REQUEST.entity';
import { groupByFormKey, lookupUser, makeFormKey } from '../isform-batch.helper';
import { IsDevFormRepository } from './is-dev.repositoty';

import { FormDto } from 'src/webform/form/dto/form.dto';
import { CreateDeveloperDto } from './dto/create-developer.dto';
import { UpdateDeveloperDto } from './dto/update-developer.dto';
import { SearchIsDevDto } from './dto/search-is-dev.dto';
import { CreateIsDevDto } from './dto/create-is-dev.dto';
import { CancelIsDevDto } from './dto/cancel-is-dev.dto';
import { PostponeIsDevDto } from './dto/postpone-is-dev.dto';
import { UpdatePlanYearDto } from './dto/update-plan-year.dto';
import { UpdateItgcDto } from './dto/update-itgc.dto';
import { CloseDeveloperJobDto } from './dto/close-developer-job.dto';

@Injectable()
export class IsDevService {
    constructor(
        @InjectRepository(ISDEV_DEVELOPER, 'mitsuConnection')
        private readonly developer: Repository<ISDEV_DEVELOPER>,
        @InjectRepository(ISDEV_REQUEST, 'mitsuConnection')
        private readonly req: Repository<ISDEV_REQUEST>,
        protected readonly formcreateservice: FormCreateService,
        private readonly doactionFlowService: DoactionFlowService,
        private readonly repo: IsDevFormRepository,
        private readonly fileService: HandleFileFormService,
        private readonly flowService: FlowService,
        private readonly usersService: UsersService,
    ) {}

    async cancel(ip: string, dto: CancelIsDevDto) {
        const reason = String(dto.CANCEL_REASON ?? '').trim();
        if (!reason) {
            throw new BadRequestException('Cancellation reason is required');
        }

        const formKey = {
            NFRMNO: Number(dto.NFRMNO),
            VORGNO: String(dto.VORGNO).trim(),
            CYEAR: String(dto.CYEAR).trim(),
            CYEAR2: String(dto.CYEAR2).trim(),
            NRUNNO: Number(dto.NRUNNO),
        };

        const cancelled = await this.repo.cancelForm(
            formKey,
            String(dto.CANCEL_BY ?? '').trim(),
            ip,
            reason,
        );

        if (!cancelled) {
            throw new NotFoundException('IS-DEV request not found');
        }

        const updated = await this.search(formKey);
        return {
            status: true,
            message: 'Project cancelled successfully',
            data: updated[0] ?? null,
        };
    }

    async postpone(ip: string, dto: PostponeIsDevDto) {
        const reason = String(dto.POSTPONE_REASON ?? '').trim();
        if (!reason) {
            throw new BadRequestException('Postpone reason is required');
        }

        const formKey = {
            NFRMNO: Number(dto.NFRMNO),
            VORGNO: String(dto.VORGNO).trim(),
            CYEAR: String(dto.CYEAR).trim(),
            CYEAR2: String(dto.CYEAR2).trim(),
            NRUNNO: Number(dto.NRUNNO),
        };
        const postponeBy = String(dto.POSTPONE_BY ?? '').trim();

        const existingList = await this.search(formKey);
        const existing: any = existingList[0];
        if (!existing) {
            throw new NotFoundException('IS-DEV request not found');
        }

        const postponed = await this.repo.postponeForm(formKey, postponeBy, ip, reason);
        if (!postponed) {
            throw new NotFoundException('IS-DEV request not found');
        }

        const baseYear =
            Number(existing.PLANYEAR) || Number(existing.CYEAR2) || new Date().getFullYear();
        const nextPlanYear = baseYear + 1;
        const reqBy = String(existing.REQ_PIC || existing.form?.VREQNO || postponeBy).trim();
        const inputBy = String(postponeBy || existing.form?.VINPUTER || reqBy).trim();

        const createdForm = await this.formcreateservice.create(
            {
                NFRMNO: existing.NFRMNO,
                VORGNO: existing.VORGNO,
                CYEAR: existing.CYEAR,
                REQBY: reqBy,
                INPUTBY: inputBy,
                REMARK: `Postponed from ${existing.CYEAR2}-${String(existing.NRUNNO).padStart(6, '0')}: ${reason}`,
            },
            ip,
        );
        if (!createdForm?.status) {
            throw new Error(createdForm?.message?.message || 'Failed to create next-year workplan');
        }

        const nextFormKey: FormDto = {
            NFRMNO: createdForm.data.NFRMNO,
            VORGNO: createdForm.data.VORGNO,
            CYEAR: createdForm.data.CYEAR,
            CYEAR2: createdForm.data.CYEAR2,
            NRUNNO: createdForm.data.NRUNNO,
        };

        await this.repo.create({
            ...nextFormKey,
            OBJECTIVE: existing.OBJECTIVE,
            OBJECTIVE_OTHER: existing.OBJECTIVE_OTHER,
            CATEGORY: existing.CATEGORY,
            JOBTYPE: existing.JOBTYPE,
            STATUS: 1,
            PLANYEAR: nextPlanYear,
            SYSTEMNAME: existing.SYSTEMNAME,
            TITLE: existing.TITLE,
            REQ_ORG: existing.REQ_ORG,
            REQ_PIC: existing.REQ_PIC,
            REQ_DATE: new Date(),
            PURPOSE: existing.PURPOSE,
            CURRENT_WORKFLOW: existing.CURRENT_WORKFLOW,
            EXPECTED_WORKFLOW: existing.EXPECTED_WORKFLOW,
            IS_ITGC: existing.IS_ITGC,
            AS400: existing.AS400,
            WINDOWS: existing.WINDOWS,
        } as any);

        if (Array.isArray(existing.benefits)) {
            for (const bf of existing.benefits) {
                const { NFRMNO, VORGNO, CYEAR, CYEAR2, NRUNNO, ...rest } = bf;
                await this.repo.createBenefit({ ...rest, ...nextFormKey });
            }
        }

        if (Array.isArray(existing.manhours)) {
            for (const mh of existing.manhours) {
                const { NFRMNO, VORGNO, CYEAR, CYEAR2, NRUNNO, ...rest } = mh;
                await this.repo.createManhours({ ...rest, ...nextFormKey });
            }
        }

        if (Array.isArray(existing.investments)) {
            for (const inv of existing.investments) {
                const { NFRMNO, VORGNO, CYEAR, CYEAR2, NRUNNO, ...rest } = inv;
                await this.repo.createInvest({ ...rest, ...nextFormKey });
            }
        }

        if (Number(existing.CATEGORY) === 4) {
            await this.repo.autoApproveForm(
                nextFormKey,
                inputBy,
                ip,
                'Auto-approved (Category 4)',
            );
        }

        const [updatedCurrent, createdNext] = await Promise.all([
            this.search(formKey),
            this.search(nextFormKey),
        ]);

        return {
            status: true,
            message: 'Project postponed and next-year workplan created successfully',
            data: updatedCurrent[0] ?? null,
            nextWorkplan: createdNext[0] ?? nextFormKey,
        };
    }

    async search(q: SearchIsDevDto) {
        const qb = this.req
            .createQueryBuilder('req')
            .leftJoinAndSelect('req.category', 'category')
            .leftJoinAndSelect('req.type', 'type')
            .leftJoinAndSelect('req.objective', 'objective')
            .leftJoinAndSelect('req.status', 'status')
            .leftJoinAndSelect('req.form', 'form')
            .leftJoinAndSelect('form.formmst', 'formmst');

        if (q && typeof (q as any).files === 'object') qb.leftJoin('req.files', 'files');
        if (q && typeof (q as any).developers === 'object') {
            qb.leftJoin('req.developers', 'developers');
        }
        if (q && typeof (q as any).benefits === 'object') qb.leftJoin('req.benefits', 'benefits');
        if (q && typeof (q as any).manhours === 'object') qb.leftJoin('req.manhours', 'manhours');
        if (q && typeof (q as any).investments === 'object') {
            qb.leftJoin('req.investments', 'investments');
        }
        if (q && typeof (q as any).flow === 'object') qb.leftJoin('form.flow', 'flow');

        await applyDynamicFilters(qb, q, 'req');
        const rows = await qb.getMany();
        if (rows.length === 0) return rows;

        const formKeys = rows.map((r) => ({
            NFRMNO: r.NFRMNO,
            VORGNO: r.VORGNO,
            CYEAR: r.CYEAR,
            CYEAR2: r.CYEAR2,
            NRUNNO: r.NRUNNO,
        }));

        const [files, developers, benefits, manhours, investments, flows] = await Promise.all([
            this.repo.findFilesByFormKeys(formKeys),
            this.repo.findDevelopersByFormKeys(formKeys),
            this.repo.findBenefitsByFormKeys(formKeys),
            this.repo.findManhoursByFormKeys(formKeys),
            this.repo.findInvestmentsByFormKeys(formKeys),
            this.repo.findFlowsByFormKeys(formKeys),
        ]);

        const userMap = await this.repo.findUsersByEmpNos(developers.map((d) => d.DEV_PIC));
        for (const dev of developers as any[]) {
            dev.info = lookupUser(userMap, dev.DEV_PIC);
        }

        const filesByKey = groupByFormKey(files);
        const devsByKey = groupByFormKey(developers);
        const benefitsByKey = groupByFormKey(benefits);
        const manhoursByKey = groupByFormKey(manhours);
        const investmentsByKey = groupByFormKey(investments);
        const flowsByKey = groupByFormKey(flows);

        for (const row of rows as any[]) {
            const key = makeFormKey(row);
            row.files = filesByKey.get(key) ?? [];
            row.developers = devsByKey.get(key) ?? [];
            row.benefits = benefitsByKey.get(key) ?? [];
            row.manhours = manhoursByKey.get(key) ?? [];
            row.investments = investmentsByKey.get(key) ?? [];
            if (row.form) {
                row.form.flow = flowsByKey.get(key) ?? [];
            }
        }

        return rows;
    }

    async create(ip: string, dto: CreateIsDevDto, files?: Express.Multer.File[]) {
        try {
            let form: FormDto;
            const { REQBY, INPUTBY, DRAFT, REMARK, ...tmp } = dto;
            const createForm = await this.formcreateservice.create(
                {
                    NFRMNO: dto.NFRMNO,
                    VORGNO: dto.VORGNO,
                    CYEAR: dto.CYEAR,
                    REQBY: REQBY,
                    INPUTBY: INPUTBY,
                    REMARK: REMARK,
                    ...(DRAFT !== undefined && { DRAFT: DRAFT }),
                },
                ip,
            );
            if (!createForm.status) {
                throw new Error(createForm.message.message);
            }
            form = {
                NFRMNO: createForm.data.NFRMNO,
                VORGNO: createForm.data.VORGNO,
                CYEAR: createForm.data.CYEAR,
                CYEAR2: createForm.data.CYEAR2,
                NRUNNO: createForm.data.NRUNNO,
            };
            await this.repo.create({ ...form, ...dto });
            // Insert files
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

            if (dto.SYSTEM_TYPE == '2') {
                const users = await this.usersService.search({
                    SPOSCODE: '30',
                    SSECCODE: '050604',
                    CSTATUS: '1',
                });
                if (users && users.length > 0) {
                    await this.flowService.updateFlow({
                        condition: {
                            ...form,
                            CEXTDATA: '01',
                        },
                        VAPVNO: users[0].SEMPNO,
                    });
                }
            }

            if (dto.benefit) {
                for (const bf of dto?.benefit) {
                    const benefitData = { ...form, ...bf };
                    await this.repo.createBenefit(benefitData);
                }
            }

            if (dto.manhours) {
                for (const mh of dto?.manhours) {
                    const manhoursData = { ...form, ...mh };
                    await this.repo.createManhours(manhoursData);
                }
            }

            if (dto.invest) {
                for (const inv of dto?.invest) {
                    const investData = { ...form, ...inv };
                    await this.repo.createInvest(investData);
                }
            }

            // Category 4 (Dev internal / org mandate) skips approval flow unless saved as draft
            if (Number(dto.CATEGORY) === 4 && String(dto.DRAFT ?? '') !== '1') {
                await this.repo.autoApproveForm(
                    form,
                    INPUTBY || REQBY,
                    ip,
                    'Auto-approved (Category 4)',
                );
            }

            const result = await this.search({
                NFRMNO: form.NFRMNO,
                VORGNO: form.VORGNO,
                CYEAR: form.CYEAR,
                CYEAR2: form.CYEAR2,
                NRUNNO: form.NRUNNO,
            });
            return result.length > 0 ? result : [form];
        } catch (error) {
            console.log(error);
            throw new Error('Request IS-DEV Form Error: ' + error.message);
        }
    }

    async update(ip: string, dto: CreateIsDevDto, files?: Express.Multer.File[]) {
        try {
            if (!dto.CYEAR2 || !dto.NRUNNO) {
                throw new Error('CYEAR2 and NRUNNO are required to update draft form');
            }

            const { REQBY, INPUTBY, DRAFT, REMARK } = dto;
            const form: FormDto = {
                NFRMNO: dto.NFRMNO,
                VORGNO: dto.VORGNO,
                CYEAR: dto.CYEAR,
                CYEAR2: dto.CYEAR2,
                NRUNNO: dto.NRUNNO,
            };

            await this.repo.create({ ...form, ...dto });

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

            if (dto.SYSTEM_TYPE == '2') {
                const users = await this.usersService.search({
                    SPOSCODE: '30',
                    SSECCODE: '050604',
                    CSTATUS: '1',
                });
                if (users && users.length > 0) {
                    await this.flowService.updateFlow({
                        condition: {
                            ...form,
                            CEXTDATA: '01',
                        },
                        VAPVNO: users[0].SEMPNO,
                    });
                }
            }

            await this.repo.deleteBenefit(form);
            if (dto.benefit) {
                for (const bf of dto.benefit) {
                    await this.repo.createBenefit({ ...form, ...bf });
                }
            }

            await this.repo.deleteManhours(form);
            if (dto.manhours) {
                for (const mh of dto.manhours) {
                    await this.repo.createManhours({ ...form, ...mh });
                }
            }

            await this.repo.deleteInvest(form);
            if (dto.invest) {
                for (const inv of dto.invest) {
                    await this.repo.createInvest({ ...form, ...inv });
                }
            }

            if (!DRAFT) {
                const actionResult = await this.doactionFlowService.doAction(
                    {
                        ...form,
                        ACTION: 'approve',
                        EMPNO: REQBY || INPUTBY,
                        REMARK: REMARK ?? '',
                    },
                    ip,
                );
                if (!actionResult.status) {
                    throw new Error(actionResult.message);
                }
            }

            const result = await this.search({
                NFRMNO: form.NFRMNO,
                VORGNO: form.VORGNO,
                CYEAR: form.CYEAR,
                CYEAR2: form.CYEAR2,
                NRUNNO: form.NRUNNO,
            });
            return result.length > 0 ? result : [form];
        } catch (error) {
            console.log(error);
            throw new Error('Update IS-DEV Form Error: ' + error.message);
        }
    }

    //ISDEV_DEVELOPER
    async updatePlanYear(dto: UpdatePlanYearDto) {
        const formKey: FormDto = {
            NFRMNO: Number(dto.NFRMNO),
            VORGNO: String(dto.VORGNO).trim(),
            CYEAR: String(dto.CYEAR).trim(),
            CYEAR2: String(dto.CYEAR2).trim(),
            NRUNNO: Number(dto.NRUNNO),
        };
        const planYear = Number(dto.PLANYEAR);
        const result = await this.repo.updatePlanYear(formKey, planYear);
        if (!result.affected) {
            throw new NotFoundException('IS-DEV request not found');
        }
        return {
            status: true,
            message: 'Plan year updated successfully',
            PLANYEAR: planYear,
        };
    }

    async updateItgc(dto: UpdateItgcDto) {
        const formKey: FormDto = {
            NFRMNO: Number(dto.NFRMNO),
            VORGNO: String(dto.VORGNO).trim(),
            CYEAR: String(dto.CYEAR).trim(),
            CYEAR2: String(dto.CYEAR2).trim(),
            NRUNNO: Number(dto.NRUNNO),
        };
        const isItgc = String(dto.IS_ITGC).trim() === '1' ? '1' : '0';
        const result = await this.repo.updateItgc(formKey, isItgc);
        if (!result.affected) {
            throw new NotFoundException('IS-DEV request not found');
        }
        return {
            status: true,
            message: 'ITGC flag updated successfully',
            IS_ITGC: isItgc,
        };
    }

    async closeDeveloperJob(ip: string, dto: CloseDeveloperJobDto) {
        const formKey: FormDto = {
            NFRMNO: Number(dto.NFRMNO),
            VORGNO: String(dto.VORGNO).trim(),
            CYEAR: String(dto.CYEAR).trim(),
            CYEAR2: String(dto.CYEAR2).trim(),
            NRUNNO: Number(dto.NRUNNO),
        };

        const actualStart = new Date(dto.DEV_ACTUALSTART);
        const actualEnd = new Date(dto.DEV_ACTUALEND);
        if (Number.isNaN(actualStart.getTime()) || Number.isNaN(actualEnd.getTime())) {
            throw new BadRequestException('Invalid start or end date');
        }
        if (actualEnd.getTime() < actualStart.getTime()) {
            throw new BadRequestException('End date must be on or after start date');
        }

        const actualTime = Number(dto.DEV_ACTUALTIME);
        if (!Number.isFinite(actualTime) || actualTime <= 0) {
            throw new BadRequestException('Actual working hours must be greater than 0');
        }

        const req = await this.repo.findRequestByKey(formKey);
        if (!req) {
            throw new NotFoundException('IS-DEV request not found');
        }

        const confirmSheetNo = String(dto.CONFIRM_SHEET_NO ?? '').trim();
        if (String(req.IS_ITGC ?? '').trim() === '1' && !confirmSheetNo) {
            throw new BadRequestException('Confirm Sheet No. is required when IS_ITGC = 1');
        }

        const outcome = await this.repo.closeDeveloperJob(
            formKey,
            Number(dto.DEV_SEQ),
            String(dto.DEV_PIC).trim(),
            ip,
            {
                DEV_ACTUALSTART: actualStart,
                DEV_ACTUALEND: actualEnd,
                DEV_ACTUALTIME: actualTime,
                CONFIRM_SHEET_NO: confirmSheetNo || null,
            },
        );

        if (!outcome.found) {
            throw new NotFoundException('Developer assignment not found');
        }
        if (outcome.forbidden) {
            throw new ForbiddenException('Only the assigned developer can close this assignment');
        }

        const updated = await this.search(formKey);
        return {
            status: true,
            message: outcome.allCompleted
                ? 'All assigned developers completed; project closed successfully'
                : 'Developer job closed successfully',
            allCompleted: outcome.allCompleted,
            totalDevs: outcome.totalDevs,
            completedDevs: outcome.completedDevs,
            data: updated[0] ?? null,
        };
    }

    async createDev(dto: CreateDeveloperDto) {
        const newDev = this.developer.create(dto as unknown as ISDEV_DEVELOPER);
        await this.developer.save(newDev);
        return await this.developer.findOne({
            where: {
                NFRMNO: dto.NFRMNO,
                VORGNO: dto.VORGNO,
                CYEAR: dto.CYEAR,
                CYEAR2: dto.CYEAR2,
                NRUNNO: dto.NRUNNO,
                DEV_SEQ: dto.DEV_SEQ,
            },
            relations: ['info'],
        });
    }

    async deleteDev(dto: UpdateDeveloperDto) {
        const devToDelete = await this.developer.findOne({
            where: {
                NFRMNO: dto.NFRMNO,
                VORGNO: dto.VORGNO,
                CYEAR: dto.CYEAR,
                CYEAR2: dto.CYEAR2,
                NRUNNO: dto.NRUNNO,
                DEV_SEQ: dto.DEV_SEQ,
            },
        });

        if (devToDelete) {
            await this.developer.remove(devToDelete);
            return { message: 'Developer deleted successfully' };
        } else {
            return { message: 'Developer not found' };
        }
    }

    //ISDEV_CATEGORY
    async findAllCategory() {
        return await this.repo.listCategory();
    }

    //ISDEV_OBJECTIVE
    async findAllObjective() {
        return await this.repo.listObjective();
    }

    //IS_DEVICEMST
    async findAllDeviceMst() {
        return await this.repo.listDevice();
    }

    //LABORCOST
    async findAllLaborcost() {
        return await this.repo.listLaborCost();
    }
}
