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

    async search(where: Partial<FireFceFdcDetail>, page: number, limit: number) {
        const [data, total] = await this.getRepository(FireFceFdcDetail).findAndCount({
            where,
            order: { NFRMNO: 'ASC', VORGNO: 'ASC', CYEAR: 'ASC', CYEAR2: 'ASC', NRUNNO: 'ASC', DID: 'ASC' },
            skip: (page - 1) * limit,
            take: limit,
        });
        return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
    }

    findOne(key: FireFceDetailKeyDto) {
        return this.getRepository(FireFceFdcDetail).findOneBy(key);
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
