import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { ISFORM3_REQUEST } from 'src/common/Entities/webform/table/ISFORM3_REQUEST.entity';
import { ISFORM3_SCHEDULE } from 'src/common/Entities/webform/table/ISFORM3_SCHEDULE.entity';
import { FormDto } from 'src/webform/form/dto/form.dto';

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
}
