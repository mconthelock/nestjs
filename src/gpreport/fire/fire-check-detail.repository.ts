import { User } from 'src/common/Entities/webform/views/AMECUSERALL.entity';
import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { FireCheckDetail } from 'src/common/Entities/gpreport/table/FIRE_CHECK_DETAIL.entity';
import { FireCheckDetailKeyDto, FireCheckHeadKeyDto } from './dto/fire-check-key.dto';
import { SearchFireCheckDetailDto } from './dto/search-fire-check-detail.dto';

@Injectable()
export class FireCheckDetailRepository extends BaseRepository {
    constructor(@InjectDataSource('mitsuConnection') dataSource: DataSource) {
        super(dataSource);
    }

    hasCheckDetails(key: FireCheckHeadKeyDto) {
        return this.getRepository(FireCheckDetail).existsBy(key);
    }

    private checkerQuery() {
        return this.getRepository(FireCheckDetail).createQueryBuilder('detail')
            .leftJoin(User, 'checker', 'checker.SEMPNO = detail.CHECKER')
            .addSelect('checker.SNAME', 'CHECKER_NAME');
    }

    async findCheckDetail(key: FireCheckDetailKeyDto) {
        const { entities, raw } = await this.checkerQuery().where(key).getRawAndEntities();
        return entities[0] ? { ...entities[0], CHECKER_NAME: raw[0]?.CHECKER_NAME ?? null } : null;
    }

    async searchCheckDetails(query: SearchFireCheckDetailDto) {
        const { page = 1, limit = 20, ...where } = query;
        const rows = this.checkerQuery().where(where);
        const total = await rows.getCount();
        const { entities, raw } = await rows.orderBy({
            'detail.NFRMNO': 'ASC',
            'detail.VORGNO': 'ASC',
            'detail.CYEAR': 'ASC',
            'detail.CYEAR2': 'ASC',
            'detail.NRUNNO': 'ASC',
            'detail.ID': 'ASC',
            'detail.FIRE_CODE': 'ASC',
        }).skip((page - 1) * limit).take(limit).getRawAndEntities();
        const data = entities.map((row, index) => ({ ...row, CHECKER_NAME: raw[index]?.CHECKER_NAME ?? null }));
        return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
    }

    createCheckDetails(data: (Partial<FireCheckDetail> & FireCheckDetailKeyDto)[]) {
        return this.getRepository(FireCheckDetail).insert(data);
    }

    async createCheckDetail(data: Partial<FireCheckDetail> & FireCheckDetailKeyDto) {
        await this.getRepository(FireCheckDetail).insert(data);
        const { NFRMNO, VORGNO, CYEAR, CYEAR2, NRUNNO, ID, FIRE_CODE } = data;
        return this.findCheckDetail({ NFRMNO, VORGNO, CYEAR, CYEAR2, NRUNNO, ID, FIRE_CODE });
    }

    updateCheckDetail(key: FireCheckDetailKeyDto, data: Partial<FireCheckDetail>) {
        return this.getRepository(FireCheckDetail).update(key, data);
    }

    deleteCheckDetail(key: FireCheckDetailKeyDto) {
        return this.getRepository(FireCheckDetail).delete(key);
    }
}
