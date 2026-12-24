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
