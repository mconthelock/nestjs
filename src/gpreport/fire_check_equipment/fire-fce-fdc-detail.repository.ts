import { User } from 'src/common/Entities/webform/views/AMECUSERALL.entity';
import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { FireFceFdcDetail } from 'src/common/Entities/gpreport/table/FIRE_FCE_FDC_DETAIL.entity';
import { FireFceDetailKeyDto } from './dto/fire-fce-key.dto';
import { FireFceFormHead } from 'src/common/Entities/gpreport/table/FIRE_FCE_FORM_HEAD.entity';
import { FireFceHeadKeyDto } from './dto/fire-fce-key.dto';

@Injectable()
export class FireFceFdcDetailRepository extends BaseRepository {
    constructor(@InjectDataSource('mitsuConnection') source: DataSource) {
        super(source);
    }

    private checkerQuery() {
        return this.getRepository(FireFceFdcDetail).createQueryBuilder('detail')
            .leftJoin(User, 'checker', 'checker.SEMPNO = detail.CHECKER')
            .addSelect('checker.SEMPNO', 'MATCHED_CHECKER')
            .addSelect('checker.SNAME', 'CHECKER_NAME');
    }

    async search(where: Partial<FireFceFdcDetail>, page: number, limit: number) {
        const query = this.checkerQuery().where(where);
        const total = await query.getCount();
        const { entities, raw } = await query.orderBy({
            'detail.NFRMNO': 'ASC', 'detail.VORGNO': 'ASC', 'detail.CYEAR': 'ASC',
            'detail.CYEAR2': 'ASC', 'detail.NRUNNO': 'ASC', 'detail.DID': 'ASC',
        }).skip((page - 1) * limit).take(limit).getRawAndEntities();
        const names = new Map(raw.filter(row => row.MATCHED_CHECKER != null)
            .map(row => [String(row.MATCHED_CHECKER).trim(), row.CHECKER_NAME as string | null]));
        const data = entities.map(row => ({ ...row, CHECKER_NAME: names.get(String(row.CHECKER).trim()) ?? null }));
        return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
    }

    async findOne(key: FireFceDetailKeyDto) {
        const { entities, raw } = await this.checkerQuery().where(key).getRawAndEntities();
        return entities[0] ? { ...entities[0], CHECKER_NAME: raw[0]?.CHECKER_NAME ?? null } : null;
    }

    insert(data: FireFceFdcDetail) {
        return this.getRepository(FireFceFdcDetail).insert(data);
    }

    update(key: FireFceDetailKeyDto, data: Partial<FireFceFdcDetail>) {
        return this.getRepository(FireFceFdcDetail).update(key, data);
    }

    delete(key: FireFceDetailKeyDto) {
        return this.getRepository(FireFceFdcDetail).delete(key);
    }

    findHead(key: FireFceHeadKeyDto) {
        return this.getRepository(FireFceFormHead).findOneBy(key);
    }
}
