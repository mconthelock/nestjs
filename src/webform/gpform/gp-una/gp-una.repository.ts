import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { applyDynamicFilters } from 'src/common/helpers/query.helper';
import { GPUNA_FORM } from 'src/common/Entities/webform/table/GPUNA_FORM.entity';
import { UNIFORM } from 'src/common/Entities/gpreport/table/UNIFORM.entity';
import { UNIFORM_TRANSACTION } from 'src/common/Entities/gpreport/table/UNIFORM_TRANSACTION.entity';
import { GPUNF_FORM } from 'src/common/Entities/webform/table/GPUNF_FORM.entity';
import { FORM } from 'src/common/Entities/webform/table/FORM.entity';
import { SearchGpUnaDto } from './dto/search-gp-una.dto';
import { GpUnaFormKey } from './gp-una.types';

@Injectable()
export class GpUnaRepository extends BaseRepository {
    constructor(@InjectDataSource('mitsuConnection') ds: DataSource) {
        super(ds);
    }

    async search(q: SearchGpUnaDto) {
        const qb = this.getRepository(GPUNA_FORM)
            .createQueryBuilder('una')
            .leftJoinAndSelect('una.form', 'form')
            .leftJoinAndSelect('form.formmst', 'formmst')
            .leftJoinAndSelect('form.flow', 'flow')
            .leftJoinAndSelect('flow.steps', 'steps')
            .orderBy('una.REPORT_YEAR', 'DESC')
            .addOrderBy('una.REPORT_MONTH', 'DESC')
            .addOrderBy('una.NRUNNO', 'DESC');
        await applyDynamicFilters(qb, q, 'una');
        return qb.getMany();
    }

    findByKey(formKey: GpUnaFormKey) {
        return this.getRepository(GPUNA_FORM)
            .createQueryBuilder('una')
            .leftJoinAndSelect('una.form', 'form')
            .leftJoinAndSelect('form.formmst', 'formmst')
            .leftJoinAndSelect('form.flow', 'flow')
            .leftJoinAndSelect('flow.steps', 'steps')
            .where('una.NFRMNO = :NFRMNO', { NFRMNO: formKey.NFRMNO })
            .andWhere('una.VORGNO = :VORGNO', { VORGNO: formKey.VORGNO })
            .andWhere('una.CYEAR = :CYEAR', { CYEAR: formKey.CYEAR })
            .andWhere('una.CYEAR2 = :CYEAR2', { CYEAR2: formKey.CYEAR2 })
            .andWhere('una.NRUNNO = :NRUNNO', { NRUNNO: formKey.NRUNNO })
            .getOne();
    }

    findActiveByPeriod(year: number, month: number) {
        return this.getRepository(GPUNA_FORM)
            .createQueryBuilder('una')
            .leftJoinAndSelect('una.form', 'form')
            .where('una.REPORT_YEAR = :year', { year })
            .andWhere('una.REPORT_MONTH = :month', { month })
            .andWhere("(form.CST IS NULL OR form.CST <> '3')")
            .orderBy('una.NRUNNO', 'DESC')
            .getOne();
    }

    insertForm(data: Partial<GPUNA_FORM>) {
        return this.getRepository(GPUNA_FORM).insert(data);
    }

    updateForm(formKey: GpUnaFormKey, data: Partial<GPUNA_FORM>) {
        return this.getRepository(GPUNA_FORM).update(formKey, data);
    }

    updateFormRemark(formKey: GpUnaFormKey, remark: string) {
        return this.getRepository(FORM).update(formKey, { VREMARK: remark });
    }

    findAllUniformsWithCategory() {
        return this.getRepository(UNIFORM)
            .createQueryBuilder('u')
            .innerJoinAndSelect('u.category', 'cat', 'cat.CATOWNER = :catowner', {
                catowner: '1',
            })
            .leftJoinAndSelect('cat.group', 'grp')
            .orderBy('grp.GROUP_SEQ', 'ASC')
            .addOrderBy('cat.CATSEQ', 'ASC')
            .addOrderBy('cat.CATID', 'ASC')
            .addOrderBy('u.PROD_ID', 'ASC')
            .getMany();
    }

    findAllTransactions() {
        return this.getRepository(UNIFORM_TRANSACTION).find({
            order: { TRS_ID: 'ASC' },
        });
    }

    findAllGpUnfForms() {
        return this.getRepository(GPUNF_FORM)
            .createQueryBuilder('unfform')
            .leftJoinAndSelect('unfform.requestType', 'requestType')
            .leftJoinAndSelect('unfform.form', 'form')
            .leftJoinAndSelect('form.formmst', 'formmst')
            .getMany();
    }
}
