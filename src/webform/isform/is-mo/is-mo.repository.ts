import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { ISMO_REQUEST } from 'src/common/Entities/webform/table/ISMO_REQUEST.entity';
import { FLOW } from 'src/common/Entities/webform/table/FLOW.entity';
import { IS_FILE } from 'src/common/Entities/webform/table/IS_FILE.entity';
import { User } from 'src/common/Entities/amec/views/user.entity';
import { FormDto } from 'src/webform/form/dto/form.dto';
import { applyDynamicFilters } from 'src/common/helpers/query.helper';
import {
    FormCompositeKey,
    fetchByFormKeys,
    fetchUsersByEmpNos,
} from '../isform-batch.helper';
import { SearchIsMoDto } from './dto/search-is-mo.dto';

export interface ComputerListItem {
    PC_NAME: string;
    UID_ID?: string;
}

@Injectable()
export class IsMoRepository extends BaseRepository {
    constructor(@InjectDataSource('mitsuConnection') private readonly ds: DataSource) {
        super(ds);
    }

    async saveRequest(data: Partial<ISMO_REQUEST>): Promise<ISMO_REQUEST> {
        const repo = this.getRepository(ISMO_REQUEST);
        return repo.save(repo.create(data));
    }

    async findOneRequest(formKey: FormDto): Promise<ISMO_REQUEST | null> {
        return this.getRepository(ISMO_REQUEST).findOne({
            where: {
                NFRMNO: formKey.NFRMNO,
                VORGNO: formKey.VORGNO,
                CYEAR: formKey.CYEAR,
                CYEAR2: formKey.CYEAR2,
                NRUNNO: formKey.NRUNNO,
            },
        });
    }

    async searchRequests(q: SearchIsMoDto): Promise<ISMO_REQUEST[]> {
        const { EMPNO, ...filters } = q || {};
        const qb = this.getRepository(ISMO_REQUEST)
            .createQueryBuilder('req')
            .leftJoinAndSelect('req.form', 'form')
            .leftJoinAndSelect('form.formmst', 'formmst');

        await applyDynamicFilters(qb, filters, 'req');
        qb.orderBy('req.CYEAR2', 'DESC').addOrderBy('req.NRUNNO', 'DESC');
        return qb.getMany();
    }

    async findFilesByFormKeys(formKeys: FormCompositeKey[]): Promise<IS_FILE[]> {
        return fetchByFormKeys(this.getRepository(IS_FILE), formKeys);
    }

    async findFlowsByFormKeys(formKeys: FormCompositeKey[]): Promise<FLOW[]> {
        return fetchByFormKeys(this.getRepository(FLOW), formKeys);
    }

    async findUsersByEmpNos(empNos: (string | null | undefined)[]): Promise<Map<string, User>> {
        return fetchUsersByEmpNos(this.getRepository(User), empNos);
    }

    async findComputers(search?: string): Promise<ComputerListItem[]> {
        const keyword = String(search ?? '').trim().toUpperCase();
        if (keyword) {
            return this.ds.query(
                `
                SELECT * FROM (
                    SELECT DISTINCT pc.PC_NAME, pc.UID_ID
                    FROM SWRULE.pcdetail pc
                    WHERE pc.PC_NAME IS NOT NULL
                      AND (UPPER(pc.PC_NAME) LIKE :1 OR UPPER(pc.UID_ID) LIKE :1)
                    ORDER BY pc.PC_NAME ASC
                ) WHERE ROWNUM <= 200
                `,
                [`%${keyword}%`],
            );
        }

        return this.ds.query(
            `
            SELECT * FROM (
                SELECT DISTINCT pc.PC_NAME, pc.UID_ID
                FROM SWRULE.pcdetail pc
                WHERE pc.PC_NAME IS NOT NULL
                ORDER BY pc.PC_NAME ASC
            ) WHERE ROWNUM <= 500
            `,
        );
    }
}
