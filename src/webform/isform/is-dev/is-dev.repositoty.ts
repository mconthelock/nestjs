import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { FormDto } from 'src/webform/form/dto/form.dto';
import { CreateIsDevDto } from './dto/create-is-dev.dto';
import { CreateBenefitDto } from './dto/create-benefit.dto';
import { CreateManhoursDto } from './dto/create-manhours.dto';
import { CreateInvestDto } from './dto/create-invest.dto';

//Master Section
import { LABORCOST } from 'src/common/Entities/webform/table/LABORCOST.entity';
import { ISDEV_OBJECTIVE } from 'src/common/Entities/webform/table/ISDEV_OBJECTIVE.entity';
import { IS_DEVICEMST } from 'src/common/Entities/webform/table/IS_DEVICEMST.entity';
import { ISDEV_CATEGORY } from 'src/common/Entities/webform/table/ISDEV_CATEGORY.entity';
import { ISDEV_STATUS } from 'src/common/Entities/webform/table/ISDEV_STATUS.entity';

//Requester Section
import { ISDEV_REQUEST } from 'src/common/Entities/webform/table/ISDEV_REQUEST.entity';
import { ISDEV_DEVELOPER } from 'src/common/Entities/webform/table/ISDEV_DEVELOPER.entity';
import { ISDEV_BENEFIT } from 'src/common/Entities/webform/table/ISDEV_BENEFIT.entity';
import { ISDEV_MANHOURS } from 'src/common/Entities/webform/table/ISDEV_MANHOURS.entity';
import { ISDEV_INVESTMENT } from 'src/common/Entities/webform/table/ISDEV_INVESTMENT.entity';
import { IS_FILE } from 'src/common/Entities/webform/table/IS_FILE.entity';
import { FLOW } from 'src/common/Entities/webform/table/FLOW.entity';
import { FORM } from 'src/common/Entities/webform/table/FORM.entity';
import { FORMMST } from 'src/common/Entities/webform/table/FORMMST.entity';
import { ISSPEC_REQUEST } from 'src/common/Entities/webform/table/ISSPEC_REQUEST.entity';
import { ISUAT_REQUEST } from 'src/common/Entities/webform/table/ISUAT_REQUEST.entity';
import { ISUAT_CHECKSHEET } from 'src/common/Entities/webform/table/ISUAT_CHECKSHEET.entity';
import { ISUAT_CHECKSHEET_RESULT } from 'src/common/Entities/webform/table/ISUAT_CHECKSHEET_RESULT.entity';
import { ISRLS_REQUEST } from 'src/common/Entities/webform/table/ISRLS_REQUEST.entity';
import { User } from 'src/common/Entities/amec/views/user.entity';
import { now as formatNow } from 'src/common/utils/dayjs.utils';
import {
    FormCompositeKey,
    fetchByFormKeys,
    fetchUsersByEmpNos,
} from '../isform-batch.helper';

@Injectable()
export class IsDevFormRepository extends BaseRepository {
    constructor(@InjectDataSource('mitsuConnection') ds: DataSource) {
        super(ds);
    }

    async create(dto: CreateIsDevDto) {
        return this.getRepository(ISDEV_REQUEST).save(dto);
    }

    async updatePlanYear(form: FormDto, planYear: number) {
        return this.getRepository(ISDEV_REQUEST).update(form, { PLANYEAR: planYear });
    }

    async updateItgc(form: FormDto, isItgc: string) {
        return this.getRepository(ISDEV_REQUEST).update(form, { IS_ITGC: isItgc });
    }

    async findRequestByKey(form: FormDto) {
        return this.getRepository(ISDEV_REQUEST).findOne({ where: form });
    }

    async closeDeveloperJob(
        form: FormDto,
        devSeq: number,
        devPic: string,
        ip: string,
        data: {
            DEV_ACTUALSTART: Date;
            DEV_ACTUALEND: Date;
            DEV_ACTUALTIME: number;
            CONFIRM_SHEET_NO?: string | null;
        },
    ) {
        const devRepo = this.getRepository(ISDEV_DEVELOPER);
        const target = await devRepo.findOne({
            where: {
                ...form,
                DEV_SEQ: devSeq,
            },
        });
        if (!target) {
            return { found: false as const, forbidden: false as const };
        }
        if (String(target.DEV_PIC ?? '').trim() !== String(devPic ?? '').trim()) {
            return { found: true as const, forbidden: true as const };
        }

        await devRepo.update(
            { ...form, DEV_SEQ: devSeq },
            {
                DEV_ACTUALSTART: data.DEV_ACTUALSTART,
                DEV_ACTUALEND: data.DEV_ACTUALEND,
                DEV_ACTUALTIME: data.DEV_ACTUALTIME,
                CONFIRM_SHEET_NO: data.CONFIRM_SHEET_NO ?? null,
            },
        );

        const allDevs = await devRepo.find({
            where: form,
            order: { DEV_SEQ: 'ASC' },
        });
        const completedDevsList = allDevs.filter(
            (d) =>
                d.DEV_ACTUALSTART != null &&
                d.DEV_ACTUALEND != null &&
                Number(d.DEV_ACTUALTIME) > 0,
        );
        const totalDevs = allDevs.length;
        const completedDevs = completedDevsList.length;
        const allCompleted = totalDevs > 0 && completedDevs === totalDevs;

        const reqRepo = this.getRepository(ISDEV_REQUEST);
        if (completedDevsList.length > 0) {
            const startTimes = completedDevsList
                .map((d) => new Date(d.DEV_ACTUALSTART).getTime())
                .filter((t) => Number.isFinite(t));
            const endTimes = completedDevsList
                .map((d) => new Date(d.DEV_ACTUALEND).getTime())
                .filter((t) => Number.isFinite(t));

            const minStart = startTimes.length > 0 ? new Date(Math.min(...startTimes)) : data.DEV_ACTUALSTART;
            const maxEnd = endTimes.length > 0 ? new Date(Math.max(...endTimes)) : data.DEV_ACTUALEND;

            if (allCompleted) {
                await reqRepo.update(form, {
                    STATUS: 8,
                    DEV_START_ACTUAL: minStart,
                    DEV_END_ACTUAL: maxEnd,
                });
                const remark = data.CONFIRM_SHEET_NO
                    ? `Job closed by ${devPic} (Confirm Sheet: ${data.CONFIRM_SHEET_NO})`
                    : `Job closed by ${devPic}`;
                await this.autoApproveForm(form, devPic, ip, remark);
            } else {
                await reqRepo.update(form, {
                    DEV_START_ACTUAL: minStart,
                });
            }
        }

        return {
            found: true as const,
            forbidden: false as const,
            allCompleted,
            totalDevs,
            completedDevs,
        };
    }

    async createBenefit(dto: CreateBenefitDto) {
        return this.getRepository(ISDEV_BENEFIT).save(dto);
    }

    async createManhours(dto: CreateManhoursDto) {
        return this.getRepository(ISDEV_MANHOURS).save(dto);
    }

    async createInvest(dto: CreateInvestDto) {
        return this.getRepository(ISDEV_INVESTMENT).save(dto);
    }

    async deleteBenefit(form: FormDto) {
        return this.getRepository(ISDEV_BENEFIT).delete(form);
    }

    async deleteManhours(form: FormDto) {
        return this.getRepository(ISDEV_MANHOURS).delete(form);
    }

    async deleteInvest(form: FormDto) {
        return this.getRepository(ISDEV_INVESTMENT).delete(form);
    }

    //List Master Data
    async listLaborCost() {
        return this.getRepository(LABORCOST).find();
    }

    async listObjective() {
        return this.getRepository(ISDEV_OBJECTIVE).find();
    }

    async listDevice() {
        return this.getRepository(IS_DEVICEMST).find();
    }

    async listCategory() {
        return this.getRepository(ISDEV_CATEGORY).find();
    }

    async findFilesByFormKeys(keys: Array<Partial<FormCompositeKey> | null | undefined>) {
        return fetchByFormKeys(this.getRepository(IS_FILE), keys);
    }

    async findDevelopersByFormKeys(keys: Array<Partial<FormCompositeKey> | null | undefined>) {
        return fetchByFormKeys(this.getRepository(ISDEV_DEVELOPER), keys, { DEV_SEQ: 'ASC' });
    }

    async findBenefitsByFormKeys(keys: Array<Partial<FormCompositeKey> | null | undefined>) {
        return fetchByFormKeys(this.getRepository(ISDEV_BENEFIT), keys);
    }

    async findManhoursByFormKeys(keys: Array<Partial<FormCompositeKey> | null | undefined>) {
        return fetchByFormKeys(this.getRepository(ISDEV_MANHOURS), keys);
    }

    async findInvestmentsByFormKeys(keys: Array<Partial<FormCompositeKey> | null | undefined>) {
        return fetchByFormKeys(this.getRepository(ISDEV_INVESTMENT), keys);
    }

    async findFlowsByFormKeys(keys: Array<Partial<FormCompositeKey> | null | undefined>) {
        return fetchByFormKeys(this.getRepository(FLOW), keys);
    }

    async findUsersByEmpNos(empNos: Array<string | null | undefined>) {
        return fetchUsersByEmpNos(this.getRepository(User), empNos);
    }

    async findGateDevelopers(
        form1Key: {
            NFRMNO: number;
            VORGNO: string;
            CYEAR: string;
            CYEAR2: string;
            NRUNNO: number;
        },
        filterDevPic?: string,
    ) {
        const qb = this.getRepository(ISDEV_DEVELOPER)
            .createQueryBuilder('dev')
            .leftJoinAndSelect('dev.info', 'info')
            .where('dev.NFRMNO = :NFRMNO', { NFRMNO: form1Key.NFRMNO })
            .andWhere('dev.VORGNO = :VORGNO', { VORGNO: form1Key.VORGNO })
            .andWhere('dev.CYEAR = :CYEAR', { CYEAR: form1Key.CYEAR })
            .andWhere('dev.CYEAR2 = :CYEAR2', { CYEAR2: form1Key.CYEAR2 })
            .andWhere('dev.NRUNNO = :NRUNNO', { NRUNNO: form1Key.NRUNNO })
            .orderBy('dev.DEV_SEQ', 'ASC');
        if (filterDevPic) {
            qb.andWhere('dev.DEV_PIC = :DEV_PIC', { DEV_PIC: filterDevPic });
        }
        return qb.getMany();
    }

    async findGateSpecs(
        refWhere: {
            REF_NFRMNO: number;
            REF_VORGNO: string;
            REF_CYEAR: string;
            REF_CYEAR2: string;
            REF_NRUNNO: number;
        },
        filterDevPic?: string,
    ) {
        const qb = this.getRepository(ISSPEC_REQUEST)
            .createQueryBuilder('spec')
            .leftJoinAndSelect('spec.form', 'form')
            .leftJoinAndSelect('form.formmst', 'formmst')
            .where('spec.REF_NFRMNO = :REF_NFRMNO', refWhere)
            .andWhere('spec.REF_VORGNO = :REF_VORGNO', refWhere)
            .andWhere('spec.REF_CYEAR = :REF_CYEAR', refWhere)
            .andWhere('spec.REF_CYEAR2 = :REF_CYEAR2', refWhere)
            .andWhere('spec.REF_NRUNNO = :REF_NRUNNO', refWhere)
            .orderBy('spec.NRUNNO', 'DESC');
        if (filterDevPic) {
            qb.andWhere('spec.DEV_PIC = :DEV_PIC', { DEV_PIC: filterDevPic });
        }
        return qb.getMany();
    }

    async findGateUats(
        refWhere: {
            REF_NFRMNO: number;
            REF_VORGNO: string;
            REF_CYEAR: string;
            REF_CYEAR2: string;
            REF_NRUNNO: number;
        },
        filterDevPic?: string,
    ) {
        const qb = this.getRepository(ISUAT_REQUEST)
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
        if (filterDevPic) {
            qb.andWhere('uat.DEV_PIC = :DEV_PIC', { DEV_PIC: filterDevPic });
        }
        return qb.getMany();
    }

    async findGateReleases(
        refWhere: {
            REF_NFRMNO: number;
            REF_VORGNO: string;
            REF_CYEAR: string;
            REF_CYEAR2: string;
            REF_NRUNNO: number;
        },
        filterDevPic?: string,
    ) {
        const qb = this.getRepository(ISRLS_REQUEST)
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
            qb.andWhere('rls.DEV_PIC = :DEV_PIC', { DEV_PIC: filterDevPic });
        }
        return qb.getMany();
    }

    async findGateUatChecksheets(keys: Array<Partial<FormCompositeKey> | null | undefined>) {
        return fetchByFormKeys(this.getRepository(ISUAT_CHECKSHEET), keys);
    }

    async findGateUatChecksheetResults(keys: Array<Partial<FormCompositeKey> | null | undefined>) {
        return fetchByFormKeys(this.getRepository(ISUAT_CHECKSHEET_RESULT), keys);
    }

    async findGateFiles(nfrmnos: number[], nrunnos: number[]) {
        if (nfrmnos.length === 0 || nrunnos.length === 0) return [];
        return this.getRepository(IS_FILE)
            .createQueryBuilder('file')
            .where('file.NFRMNO IN (:...nfrmnos)', { nfrmnos })
            .andWhere('file.NRUNNO IN (:...nrunnos)', { nrunnos })
            .getMany();
    }

    async findGateParentForm1Key(formKey: {
        NFRMNO: number;
        VORGNO: string;
        CYEAR: string;
        CYEAR2: string;
        NRUNNO: number;
    }): Promise<{
        NFRMNO: number;
        VORGNO: string;
        CYEAR: string;
        CYEAR2: string;
        NRUNNO: number;
    } | null> {
        const mst = await this.getRepository(FORMMST).findOne({
            where: {
                NNO: Number(formKey.NFRMNO),
                VORGNO: String(formKey.VORGNO ?? '').trim(),
                CYEAR: String(formKey.CYEAR ?? '').trim(),
            },
        });
        const vaname = String(mst?.VANAME ?? '').trim().toUpperCase();

        let refRow: {
            REF_NFRMNO?: number;
            REF_VORGNO?: string;
            REF_CYEAR?: string;
            REF_CYEAR2?: string;
            REF_NRUNNO?: number;
        } | null = null;

        const whereKey = {
            NFRMNO: Number(formKey.NFRMNO),
            VORGNO: String(formKey.VORGNO ?? '').trim(),
            CYEAR: String(formKey.CYEAR ?? '').trim(),
            CYEAR2: String(formKey.CYEAR2 ?? '').trim(),
            NRUNNO: Number(formKey.NRUNNO),
        };

        if (vaname === 'IS-SPEC') {
            refRow = await this.getRepository(ISSPEC_REQUEST).findOne({ where: whereKey });
        } else if (vaname === 'IS-UAT') {
            refRow = await this.getRepository(ISUAT_REQUEST).findOne({ where: whereKey });
        } else if (vaname === 'IS-RLS') {
            refRow = await this.getRepository(ISRLS_REQUEST).findOne({ where: whereKey });
        } else {
            return null;
        }

        if (
            !refRow ||
            refRow.REF_NFRMNO == null ||
            refRow.REF_NRUNNO == null ||
            !refRow.REF_VORGNO ||
            !refRow.REF_CYEAR ||
            !refRow.REF_CYEAR2
        ) {
            return null;
        }

        return {
            NFRMNO: Number(refRow.REF_NFRMNO),
            VORGNO: String(refRow.REF_VORGNO).trim(),
            CYEAR: String(refRow.REF_CYEAR).trim(),
            CYEAR2: String(refRow.REF_CYEAR2).trim(),
            NRUNNO: Number(refRow.REF_NRUNNO),
        };
    }

    async markCompletedFromGates(
        formKey: {
            NFRMNO: number;
            VORGNO: string;
            CYEAR: string;
            CYEAR2: string;
            NRUNNO: number;
        },
        dates: {
            devStartActual?: Date | null;
            devEndActual: Date;
        },
    ): Promise<{ updated: boolean; alreadyCompleted: boolean }> {
        const reqRepo = this.getRepository(ISDEV_REQUEST);
        const existing = await reqRepo.findOne({
            where: formKey,
            relations: ['form', 'status'],
        });
        if (!existing) {
            return { updated: false, alreadyCompleted: false };
        }

        const cst = String(existing.form?.CST ?? '').trim();
        const statusText = `${existing.status?.STATUS_ACTION ?? ''} ${existing.status?.STATUS_DESC ?? ''}`;
        if (cst === '3' || cst === '9' || /cancel|postpone/i.test(statusText)) {
            return { updated: false, alreadyCompleted: false };
        }

        const isStatusCompleted = Number(existing.STATUS) === 8;
        const hasEndActual = existing.DEV_END_ACTUAL != null;
        if (isStatusCompleted && hasEndActual) {
            return { updated: false, alreadyCompleted: true };
        }

        const patch: Partial<ISDEV_REQUEST> = {};
        if (!isStatusCompleted) {
            patch.STATUS = 8;
        }
        if (!hasEndActual) {
            patch.DEV_END_ACTUAL = dates.devEndActual;
        }
        if (existing.DEV_START_ACTUAL == null && dates.devStartActual != null) {
            patch.DEV_START_ACTUAL = dates.devStartActual;
        }

        await reqRepo.update(formKey, patch);
        return { updated: true, alreadyCompleted: false };
    }

    async autoApproveForm(
        formKey: {
            NFRMNO: number;
            VORGNO: string;
            CYEAR: string;
            CYEAR2: string;
            NRUNNO: number;
        },
        empno: string,
        ip: string,
        remark: string,
    ) {
        const apvDate = new Date();
        const apvTime = formatNow('HH:mm:ss');

        await this.getRepository(FLOW)
            .createQueryBuilder()
            .update(FLOW)
            .set({
                CAPVSTNO: '1',
                CSTEPST: '5',
                DAPVDATE: apvDate,
                CAPVTIME: apvTime,
                VREALAPV: empno,
                VREMARK: remark,
                VREMOTE: ip,
            })
            .where('NFRMNO = :NFRMNO', { NFRMNO: formKey.NFRMNO })
            .andWhere('VORGNO = :VORGNO', { VORGNO: formKey.VORGNO })
            .andWhere('CYEAR = :CYEAR', { CYEAR: formKey.CYEAR })
            .andWhere('CYEAR2 = :CYEAR2', { CYEAR2: formKey.CYEAR2 })
            .andWhere('NRUNNO = :NRUNNO', { NRUNNO: formKey.NRUNNO })
            .andWhere('CAPVSTNO = :CAPVSTNO', { CAPVSTNO: '0' })
            .execute();

        await this.getRepository(FORM).update(formKey, {
            CST: '2',
        });
    }

    async cancelForm(
        formKey: {
            NFRMNO: number;
            VORGNO: string;
            CYEAR: string;
            CYEAR2: string;
            NRUNNO: number;
        },
        empno: string,
        ip: string,
        reason: string,
    ) {
        const reqRepo = this.getRepository(ISDEV_REQUEST);
        const existing = await reqRepo.findOne({ where: formKey });
        if (!existing) {
            return null;
        }

        const statuses = await this.getRepository(ISDEV_STATUS).find();
        const cancelStatus = statuses.find((st) =>
            /cancel/i.test(`${st.STATUS_ACTION ?? ''} ${st.STATUS_DESC ?? ''}`),
        );
        if (cancelStatus) {
            await reqRepo.update(formKey, { STATUS: cancelStatus.STATUS_ID });
        }

        const apvDate = new Date();
        const apvTime = formatNow('HH:mm:ss');

        await this.getRepository(FLOW)
            .createQueryBuilder()
            .update(FLOW)
            .set({
                CAPVSTNO: '2',
                CSTEPST: '5',
                DAPVDATE: apvDate,
                CAPVTIME: apvTime,
                VREALAPV: empno,
                VREMARK: reason,
                VREMOTE: ip,
            })
            .where('NFRMNO = :NFRMNO', { NFRMNO: formKey.NFRMNO })
            .andWhere('VORGNO = :VORGNO', { VORGNO: formKey.VORGNO })
            .andWhere('CYEAR = :CYEAR', { CYEAR: formKey.CYEAR })
            .andWhere('CYEAR2 = :CYEAR2', { CYEAR2: formKey.CYEAR2 })
            .andWhere('NRUNNO = :NRUNNO', { NRUNNO: formKey.NRUNNO })
            .andWhere('CAPVSTNO = :CAPVSTNO', { CAPVSTNO: '0' })
            .execute();

        await this.getRepository(FORM).update(formKey, {
            CST: '3',
            VREMARK: reason,
        });

        return existing;
    }

    async postponeForm(
        formKey: {
            NFRMNO: number;
            VORGNO: string;
            CYEAR: string;
            CYEAR2: string;
            NRUNNO: number;
        },
        empno: string,
        ip: string,
        reason: string,
    ) {
        const reqRepo = this.getRepository(ISDEV_REQUEST);
        const existing = await reqRepo.findOne({ where: formKey });
        if (!existing) {
            return null;
        }

        const statuses = await this.getRepository(ISDEV_STATUS).find();
        const postponeStatus = statuses.find((st) =>
            /postpone/i.test(`${st.STATUS_ACTION ?? ''} ${st.STATUS_DESC ?? ''}`),
        );
        if (postponeStatus) {
            await reqRepo.update(formKey, { STATUS: postponeStatus.STATUS_ID });
        }

        const apvDate = new Date();
        const apvTime = formatNow('HH:mm:ss');

        await this.getRepository(FLOW)
            .createQueryBuilder()
            .update(FLOW)
            .set({
                CAPVSTNO: '2',
                CSTEPST: '5',
                DAPVDATE: apvDate,
                CAPVTIME: apvTime,
                VREALAPV: empno,
                VREMARK: reason,
                VREMOTE: ip,
            })
            .where('NFRMNO = :NFRMNO', { NFRMNO: formKey.NFRMNO })
            .andWhere('VORGNO = :VORGNO', { VORGNO: formKey.VORGNO })
            .andWhere('CYEAR = :CYEAR', { CYEAR: formKey.CYEAR })
            .andWhere('CYEAR2 = :CYEAR2', { CYEAR2: formKey.CYEAR2 })
            .andWhere('NRUNNO = :NRUNNO', { NRUNNO: formKey.NRUNNO })
            .andWhere('CAPVSTNO = :CAPVSTNO', { CAPVSTNO: '0' })
            .execute();

        await this.getRepository(FORM).update(formKey, {
            CST: '3',
            VREMARK: reason,
        });

        return existing;
    }
}
