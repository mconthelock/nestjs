import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { FORM } from 'src/common/Entities/webform/table/FORM.entity';
import {
    IEBGP_FORM,
    IeBgpFormStatus,
} from 'src/common/Entities/webform/table/IEBGP_FORM.entity';
import { IEBGP_FORM_DETAIL } from 'src/common/Entities/webform/table/IEBGP_FORM_DETAIL.entity';
import { IEBGP_PAYMENT_PLAN } from 'src/common/Entities/webform/table/IEBGP_PAYMENT_PLAN.entity';
import { ListIeBgpQueryDto } from './dto/ie-bgp-query.dto';

export interface IeBgpFormKey {
    NFRMNO: number;
    VORGNO: string;
    CYEAR: string;
    CYEAR2: string;
    NRUNNO: number;
}

@Injectable()
export class IeBgpRepository extends BaseRepository {
    constructor(@InjectDataSource('mitsuConnection') ds: DataSource) {
        super(ds);
    }

    async findForms(filters?: ListIeBgpQueryDto): Promise<IEBGP_FORM[]> {
        const qb = this.getRepository(IEBGP_FORM)
            .createQueryBuilder('form')
            .leftJoinAndSelect('form.form', 'webform')
            .orderBy('form.UPDATED_AT', 'DESC')
            .addOrderBy('form.NRUNNO', 'DESC');

        if (filters?.fiscalYear !== undefined) {
            qb.andWhere('form.FISCAL_YEAR = :fiscalYear', {
                fiscalYear: filters.fiscalYear,
            });
        }
        if (filters?.cycleId !== undefined) {
            qb.andWhere('form.CYCLE_ID = :cycleId', {
                cycleId: filters.cycleId,
            });
        }
        if (filters?.cycleType) {
            qb.andWhere('form.CYCLE_TYPE = :cycleType', {
                cycleType: filters.cycleType,
            });
        }
        if (filters?.divId?.trim()) {
            qb.andWhere('form.DIV_ID = :divId', {
                divId: filters.divId.trim(),
            });
        }
        if (filters?.deptId?.trim()) {
            qb.andWhere('form.DEPT_ID = :deptId', {
                deptId: filters.deptId.trim(),
            });
        }
        if (filters?.costCenterId?.trim()) {
            qb.andWhere('form.COST_CENTER_ID = :costCenterId', {
                costCenterId: filters.costCenterId.trim(),
            });
        }
        if (filters?.status) {
            qb.andWhere('form.STATUS = :status', {
                status: filters.status,
            });
        }
        if (filters?.submittedBy?.trim()) {
            qb.andWhere('form.SUBMITTED_BY = :submittedBy', {
                submittedBy: filters.submittedBy.trim(),
            });
        }

        return qb.getMany();
    }

    async findFormByKey(
        key: IeBgpFormKey,
        withRelations = true,
    ): Promise<IEBGP_FORM | null> {
        return this.getRepository(IEBGP_FORM).findOne({
            where: {
                NFRMNO: key.NFRMNO,
                VORGNO: key.VORGNO,
                CYEAR: key.CYEAR,
                CYEAR2: key.CYEAR2,
                NRUNNO: key.NRUNNO,
            },
            relations: withRelations
                ? ['details', 'details.paymentPlans', 'form', 'form.flow']
                : [],
        });
    }

    async saveFormHeader(data: Partial<IEBGP_FORM>): Promise<IEBGP_FORM> {
        const repo = this.getRepository(IEBGP_FORM);
        return repo.save(repo.create(data));
    }

    async updateFormStatus(
        key: IeBgpFormKey,
        status: IeBgpFormStatus,
        extra?: Partial<IEBGP_FORM>,
    ): Promise<void> {
        await this.getRepository(IEBGP_FORM).update(key, {
            STATUS: status,
            ...(extra ?? {}),
        });
    }

    async deletePaymentPlansByFormKey(key: IeBgpFormKey): Promise<void> {
        await this.getRepository(IEBGP_PAYMENT_PLAN).delete({
            NFRMNO: key.NFRMNO,
            VORGNO: key.VORGNO,
            CYEAR: key.CYEAR,
            CYEAR2: key.CYEAR2,
            NRUNNO: key.NRUNNO,
        });
    }

    async deleteDetailsByFormKey(key: IeBgpFormKey): Promise<void> {
        await this.getRepository(IEBGP_FORM_DETAIL).delete({
            NFRMNO: key.NFRMNO,
            VORGNO: key.VORGNO,
            CYEAR: key.CYEAR,
            CYEAR2: key.CYEAR2,
            NRUNNO: key.NRUNNO,
        });
    }

    async saveFormDetails(
        details: Partial<IEBGP_FORM_DETAIL>[],
    ): Promise<IEBGP_FORM_DETAIL[]> {
        if (!details.length) {
            return [];
        }
        const repo = this.getRepository(IEBGP_FORM_DETAIL);
        return repo.save(details.map((d) => repo.create(d)));
    }

    async savePaymentPlans(
        plans: Partial<IEBGP_PAYMENT_PLAN>[],
    ): Promise<IEBGP_PAYMENT_PLAN[]> {
        if (!plans.length) {
            return [];
        }
        const repo = this.getRepository(IEBGP_PAYMENT_PLAN);
        return repo.save(plans.map((p) => repo.create(p)));
    }

    async updateWebformCst(key: IeBgpFormKey, cst: string): Promise<void> {
        await this.getRepository(FORM).update(
            {
                NFRMNO: key.NFRMNO,
                VORGNO: key.VORGNO,
                CYEAR: key.CYEAR,
                CYEAR2: key.CYEAR2,
                NRUNNO: key.NRUNNO,
            },
            { CST: cst },
        );
    }
}
