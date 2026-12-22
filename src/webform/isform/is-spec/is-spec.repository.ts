import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { ISSPEC_REQUEST } from 'src/common/Entities/webform/table/ISSPEC_REQUEST.entity';
import { ISDEV_REQUEST } from 'src/common/Entities/webform/table/ISDEV_REQUEST.entity';
import { ISDEV_DEVELOPER } from 'src/common/Entities/webform/table/ISDEV_DEVELOPER.entity';
import { FORMMST } from 'src/common/Entities/webform/table/FORMMST.entity';
import { FLOW } from 'src/common/Entities/webform/table/FLOW.entity';
import { IS_FILE } from 'src/common/Entities/webform/table/IS_FILE.entity';
import { User } from 'src/common/Entities/amec/views/user.entity';
import { FormDto } from 'src/webform/form/dto/form.dto';
import {
    FormCompositeKey,
    fetchByFormKeys,
    fetchUsersByEmpNos,
} from '../isform-batch.helper';

@Injectable()
export class IsSpecRepository extends BaseRepository {
    constructor(@InjectDataSource('mitsuConnection') ds: DataSource) {
        super(ds);
    }

    async saveRequest(data: Partial<ISSPEC_REQUEST>) {
        const repo = this.getRepository(ISSPEC_REQUEST);
        return repo.save(repo.create(data));
    }

    async findRequestOne(form: FormDto) {
        return this.getRepository(ISSPEC_REQUEST).findOne({
            where: {
                NFRMNO: form.NFRMNO,
                VORGNO: form.VORGNO,
                CYEAR: form.CYEAR,
                CYEAR2: form.CYEAR2,
                NRUNNO: form.NRUNNO,
            },
            relations: ['form', 'form.formmst'],
        });
    }

    async findFormMasterByKey(nfrmno: number, vorgno: string, cyear: string) {
        return this.getRepository(FORMMST).findOne({
            where: { NNO: nfrmno, VORGNO: vorgno, CYEAR: cyear },
        });
    }

    async findFormMasterByVaname(vaname: string) {
        return this.getRepository(FORMMST).findOne({
            where: { VANAME: vaname, CSTATUS: '1' },
        });
    }

    async findForm1One(form1Key: FormDto) {
        return this.getRepository(ISDEV_REQUEST).findOne({
            where: {
                NFRMNO: form1Key.NFRMNO,
                VORGNO: form1Key.VORGNO,
                CYEAR: form1Key.CYEAR,
                CYEAR2: form1Key.CYEAR2,
                NRUNNO: form1Key.NRUNNO,
            },
        });
    }

    async findDeveloper(form1Key: FormDto, devPic: string) {
        return this.getRepository(ISDEV_DEVELOPER).findOne({
            where: {
                NFRMNO: form1Key.NFRMNO,
                VORGNO: form1Key.VORGNO,
                CYEAR: form1Key.CYEAR,
                CYEAR2: form1Key.CYEAR2,
                NRUNNO: form1Key.NRUNNO,
                DEV_PIC: devPic,
            },
        });
    }

    async findFlowsByFormKeys(keys: Array<Partial<FormCompositeKey> | null | undefined>) {
        return fetchByFormKeys(this.getRepository(FLOW), keys);
    }

    async findFilesByFormKeys(keys: Array<Partial<FormCompositeKey> | null | undefined>) {
        return fetchByFormKeys(this.getRepository(IS_FILE), keys);
    }

    async findUsersByEmpNos(empNos: Array<string | null | undefined>) {
        return fetchUsersByEmpNos(this.getRepository(User), empNos);
    }
}
