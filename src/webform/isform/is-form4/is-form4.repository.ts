import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { ISFORM4_REQUEST } from 'src/common/Entities/webform/table/ISFORM4_REQUEST.entity';
import { ISFORM4_ACTUAL_BENEFIT } from 'src/common/Entities/webform/table/ISFORM4_ACTUAL_BENEFIT.entity';
import { ISDEV_REQUEST } from 'src/common/Entities/webform/table/ISDEV_REQUEST.entity';
import { ISDEV_DEVELOPER } from 'src/common/Entities/webform/table/ISDEV_DEVELOPER.entity';
import { ISDEV_BENEFIT } from 'src/common/Entities/webform/table/ISDEV_BENEFIT.entity';
import { ISDEV_MANHOURS } from 'src/common/Entities/webform/table/ISDEV_MANHOURS.entity';
import { ISDEV_INVESTMENT } from 'src/common/Entities/webform/table/ISDEV_INVESTMENT.entity';
import { IS_DEVICEMST } from 'src/common/Entities/webform/table/IS_DEVICEMST.entity';
import { LABORCOST } from 'src/common/Entities/webform/table/LABORCOST.entity';
import { FORM } from 'src/common/Entities/webform/table/FORM.entity';
import { FLOW } from 'src/common/Entities/webform/table/FLOW.entity';
import { User } from 'src/common/Entities/amec/views/user.entity';
import { FormDto } from 'src/webform/form/dto/form.dto';
import {
    FormCompositeKey,
    fetchByFormKeys,
    fetchUsersByEmpNos,
} from '../isform-batch.helper';

export interface RefForm1Key {
    REF_NFRMNO: number;
    REF_VORGNO: string;
    REF_CYEAR: string;
    REF_CYEAR2: string;
    REF_NRUNNO: number;
}

@Injectable()
export class IsForm4Repository extends BaseRepository {
    constructor(@InjectDataSource('mitsuConnection') ds: DataSource) {
        super(ds);
    }

    async saveRequest(data: Partial<ISFORM4_REQUEST>) {
        const repo = this.getRepository(ISFORM4_REQUEST);
        return repo.save(repo.create(data));
    }

    async replaceActualBenefits(form: FormDto, items: Partial<ISFORM4_ACTUAL_BENEFIT>[]) {
        const repo = this.getRepository(ISFORM4_ACTUAL_BENEFIT);
        await repo.delete({
            NFRMNO: form.NFRMNO,
            VORGNO: form.VORGNO,
            CYEAR: form.CYEAR,
            CYEAR2: form.CYEAR2,
            NRUNNO: form.NRUNNO,
        });
        if (!items || items.length === 0) return [];
        return repo.save(
            items.map((item) =>
                repo.create({
                    ...item,
                    NFRMNO: form.NFRMNO,
                    VORGNO: form.VORGNO,
                    CYEAR: form.CYEAR,
                    CYEAR2: form.CYEAR2,
                    NRUNNO: form.NRUNNO,
                }),
            ),
        );
    }

    async findRequestOne(form: FormDto) {
        return this.getRepository(ISFORM4_REQUEST).findOne({
            where: {
                NFRMNO: form.NFRMNO,
                VORGNO: form.VORGNO,
                CYEAR: form.CYEAR,
                CYEAR2: form.CYEAR2,
                NRUNNO: form.NRUNNO,
            },
        });
    }

    async findByRefForm1(ref: RefForm1Key) {
        return this.getRepository(ISFORM4_REQUEST).find({
            where: ref,
            relations: ['form'],
            order: { NRUNNO: 'DESC' },
        });
    }

    async updateFormStatus(formKey: FormDto, cst: string) {
        return this.getRepository(FORM).update(formKey, { CST: cst });
    }

    /**
     * Find completed FORM-1 (CATEGORY=1) and IS-DEV (CATEGORY=2) projects
     * whose DEV_END_ACTUAL is on or before cutoffDate (1 month ago),
     * excluding cancelled forms (CST = '3').
     */
    async findEligibleCompletedProjects(cutoffDate: Date): Promise<ISDEV_REQUEST[]> {
        return this.getRepository(ISDEV_REQUEST)
            .createQueryBuilder('req')
            .leftJoinAndSelect('req.form', 'form')
            .where('req.STATUS = :status', { status: 8 })
            .andWhere('req.CATEGORY IN (:...categories)', { categories: [1, 2] })
            .andWhere('req.DEV_END_ACTUAL IS NOT NULL')
            .andWhere('req.DEV_END_ACTUAL <= :cutoffDate', { cutoffDate })
            .andWhere('(form.CST IS NULL OR form.CST <> :cancelled)', { cancelled: '3' })
            .orderBy('req.DEV_END_ACTUAL', 'ASC')
            .getMany();
    }

    async listLaborCosts(): Promise<LABORCOST[]> {
        return this.getRepository(LABORCOST).find({
            order: { FYEAR: 'DESC', POSITION: 'ASC' },
        });
    }

    async listDevices(): Promise<IS_DEVICEMST[]> {
        return this.getRepository(IS_DEVICEMST).find();
    }

    async findFlowsByFormKeys(keys: Array<Partial<FormCompositeKey> | null | undefined>) {
        return fetchByFormKeys(this.getRepository(FLOW), keys);
    }

    async findActualBenefitsByFormKeys(keys: Array<Partial<FormCompositeKey> | null | undefined>) {
        return fetchByFormKeys(this.getRepository(ISFORM4_ACTUAL_BENEFIT), keys, {
            BENEFIT_TYPE: 'ASC',
        });
    }

    async findDevelopersByFormKeys(keys: Array<Partial<FormCompositeKey> | null | undefined>) {
        return fetchByFormKeys(this.getRepository(ISDEV_DEVELOPER), keys, { DEV_SEQ: 'ASC' });
    }

    async findBenefitsByFormKeys(keys: Array<Partial<FormCompositeKey> | null | undefined>) {
        return fetchByFormKeys(this.getRepository(ISDEV_BENEFIT), keys, { BENEFIT_TYPE: 'ASC' });
    }

    async findManhoursByFormKeys(keys: Array<Partial<FormCompositeKey> | null | undefined>) {
        return fetchByFormKeys(this.getRepository(ISDEV_MANHOURS), keys);
    }

    async findInvestmentsByFormKeys(keys: Array<Partial<FormCompositeKey> | null | undefined>) {
        return fetchByFormKeys(this.getRepository(ISDEV_INVESTMENT), keys);
    }

    async findUsersByEmpNos(empNos: Array<string | null | undefined>) {
        return fetchUsersByEmpNos(this.getRepository(User), empNos);
    }
}
