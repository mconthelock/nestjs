import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { ISFORM3_REQUEST } from 'src/common/Entities/webform/table/ISFORM3_REQUEST.entity';
import { ISFORM3_SCHEDULE } from 'src/common/Entities/webform/table/ISFORM3_SCHEDULE.entity';
import { ISFORM3_PREDRAFT } from 'src/common/Entities/webform/table/ISFORM3_PREDRAFT.entity';
import { FLOW } from 'src/common/Entities/webform/table/FLOW.entity';
import { User } from 'src/common/Entities/amec/views/user.entity';
import { FormDto } from 'src/webform/form/dto/form.dto';
import {
    FormCompositeKey,
    fetchByFormKeys,
    fetchUsersByEmpNos,
} from '../isform-batch.helper';

export interface IsForm3PreDraftKey {
    REF_NFRMNO: number;
    REF_VORGNO: string;
    REF_CYEAR: string;
    REF_CYEAR2: string;
    REF_NRUNNO: number;
    DEV_PIC: string;
}

@Injectable()
export class IsForm3Repository extends BaseRepository {
    constructor(@InjectDataSource('mitsuConnection') ds: DataSource) {
        super(ds);
    }

    async saveRequest(data: Partial<ISFORM3_REQUEST>) {
        const repo = this.getRepository(ISFORM3_REQUEST);
        return repo.save(repo.create(data));
    }

    async findRequestOne(form: FormDto) {
        return this.getRepository(ISFORM3_REQUEST).findOne({
            where: {
                NFRMNO: form.NFRMNO,
                VORGNO: form.VORGNO,
                CYEAR: form.CYEAR,
                CYEAR2: form.CYEAR2,
                NRUNNO: form.NRUNNO,
            },
        });
    }

    async findByRefForm1AndDevSeq(
        ref: {
            REF_NFRMNO: number;
            REF_VORGNO: string;
            REF_CYEAR: string;
            REF_CYEAR2: string;
            REF_NRUNNO: number;
            REF_DEV_SEQ: number;
        },
    ) {
        return this.getRepository(ISFORM3_REQUEST).find({
            where: ref,
            relations: ['form'],
            order: { NRUNNO: 'DESC' },
        });
    }

    async deleteSchedules(form: FormDto) {
        return this.getRepository(ISFORM3_SCHEDULE).delete({
            NFRMNO: form.NFRMNO,
            VORGNO: form.VORGNO,
            CYEAR: form.CYEAR,
            CYEAR2: form.CYEAR2,
            NRUNNO: form.NRUNNO,
        });
    }

    async saveSchedules(items: Partial<ISFORM3_SCHEDULE>[]) {
        if (!items.length) return [];
        const repo = this.getRepository(ISFORM3_SCHEDULE);
        return repo.save(items.map((item) => repo.create(item)));
    }

    async findRequestWithSchedules(form: FormDto) {
        return this.getRepository(ISFORM3_REQUEST)
            .createQueryBuilder('f3')
            .leftJoinAndSelect('f3.schedules', 'schedules')
            .where(
                'f3.NFRMNO = :NFRMNO AND f3.VORGNO = :VORGNO AND f3.CYEAR = :CYEAR AND f3.CYEAR2 = :CYEAR2 AND f3.NRUNNO = :NRUNNO',
                form,
            )
            .getOne();
    }

    async findPreDrafts(where: Record<string, any>) {
        return this.getRepository(ISFORM3_PREDRAFT).find({
            where,
            order: { DEV_PIC: 'ASC', SEQ_NO: 'ASC' },
        });
    }

    async deletePreDrafts(refKey: IsForm3PreDraftKey) {
        return this.getRepository(ISFORM3_PREDRAFT).delete(refKey);
    }

    async savePreDrafts(items: Partial<ISFORM3_PREDRAFT>[]) {
        if (!items.length) return [];
        const repo = this.getRepository(ISFORM3_PREDRAFT);
        return repo.save(items.map((item) => repo.create(item)));
    }

    async findFlowsByFormKeys(keys: Array<Partial<FormCompositeKey> | null | undefined>) {
        return fetchByFormKeys(this.getRepository(FLOW), keys);
    }

    async findSchedulesByFormKeys(keys: Array<Partial<FormCompositeKey> | null | undefined>) {
        return fetchByFormKeys(this.getRepository(ISFORM3_SCHEDULE), keys, { SEQ_NO: 'ASC' });
    }

    async findUsersByEmpNos(empNos: Array<string | null | undefined>) {
        return fetchUsersByEmpNos(this.getRepository(User), empNos);
    }
}
