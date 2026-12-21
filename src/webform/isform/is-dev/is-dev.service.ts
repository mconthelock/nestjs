import { Injectable } from '@nestjs/common';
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
