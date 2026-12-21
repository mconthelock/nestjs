import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { ISFORM2_REQUEST } from 'src/common/Entities/webform/table/ISFORM2_REQUEST.entity';
import { ISFORM2_PREDRAFT } from 'src/common/Entities/webform/table/ISFORM2_PREDRAFT.entity';
import { ISFORM2_MEETING } from 'src/common/Entities/webform/table/ISFORM2_MEETING.entity';
import { ISDEV_REQUEST } from 'src/common/Entities/webform/table/ISDEV_REQUEST.entity';
import { ISDEV_DEVELOPER } from 'src/common/Entities/webform/table/ISDEV_DEVELOPER.entity';
import { FORM } from 'src/common/Entities/webform/table/FORM.entity';
import { FLOW } from 'src/common/Entities/webform/table/FLOW.entity';
import { IS_FILE } from 'src/common/Entities/webform/table/IS_FILE.entity';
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
export class IsForm2Repository extends BaseRepository {
    constructor(@InjectDataSource('mitsuConnection') ds: DataSource) {
        super(ds);
    }

    async saveRequest(data: Partial<ISFORM2_REQUEST>) {
        const repo = this.getRepository(ISFORM2_REQUEST);
        return repo.save(repo.create(data));
    }

    async findRequestOne(form: FormDto) {
        return this.getRepository(ISFORM2_REQUEST).findOne({
            where: {
                NFRMNO: form.NFRMNO,
                VORGNO: form.VORGNO,
                CYEAR: form.CYEAR,
                CYEAR2: form.CYEAR2,
                NRUNNO: form.NRUNNO,
            },
        });
    }

    async findByRefForm1(ref: {
        REF_NFRMNO: number;
        REF_VORGNO: string;
        REF_CYEAR: string;
        REF_CYEAR2: string;
        REF_NRUNNO: number;
    }) {
        return this.getRepository(ISFORM2_REQUEST).find({
            where: ref,
            relations: ['form'],
            order: { NRUNNO: 'DESC' },
        });
    }

    async updateForm1SpecConfirmActual(form1Key: FormDto, confirmedAt: Date) {
        return this.getRepository(ISDEV_REQUEST).update(form1Key, {
            SPEC_CONFIRM_ACTUAL: confirmedAt,
        });
    }

    async updateFormStatus(formKey: FormDto, cst: string) {
        return this.getRepository(FORM).update(formKey, { CST: cst });
    }

    async findPreDraft(ref: RefForm1Key) {
        return this.getRepository(ISFORM2_PREDRAFT).findOne({ where: ref });
    }

    async savePreDraft(data: Partial<ISFORM2_PREDRAFT>) {
        const repo = this.getRepository(ISFORM2_PREDRAFT);
        return repo.save(repo.create(data));
    }

    async listMeetings(ref: RefForm1Key) {
        return this.getRepository(ISFORM2_MEETING).find({
            where: ref,
            order: { MEETING_DATE: 'DESC', MEETING_SEQ: 'DESC' },
        });
    }

    async findLastMeeting(ref: RefForm1Key) {
        return this.getRepository(ISFORM2_MEETING).findOne({
            where: ref,
            order: { MEETING_SEQ: 'DESC' },
        });
    }

    async saveMeeting(data: Partial<ISFORM2_MEETING>) {
        const repo = this.getRepository(ISFORM2_MEETING);
        return repo.save(repo.create(data));
    }

    async findFlowsByFormKeys(keys: Array<Partial<FormCompositeKey> | null | undefined>) {
        return fetchByFormKeys(this.getRepository(FLOW), keys);
    }

    async findDevelopersByFormKeys(keys: Array<Partial<FormCompositeKey> | null | undefined>) {
        return fetchByFormKeys(this.getRepository(ISDEV_DEVELOPER), keys, { DEV_SEQ: 'ASC' });
    }

    async findFilesByFormKeys(keys: Array<Partial<FormCompositeKey> | null | undefined>) {
        return fetchByFormKeys(this.getRepository(IS_FILE), keys);
    }

    async findUsersByEmpNos(empNos: Array<string | null | undefined>) {
        return fetchUsersByEmpNos(this.getRepository(User), empNos);
    }
}
