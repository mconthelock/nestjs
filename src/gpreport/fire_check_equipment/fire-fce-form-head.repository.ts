import { FireFceFdcDetail } from 'src/common/Entities/gpreport/table/FIRE_FCE_FDC_DETAIL.entity';
import { FireFceCabinetDetail } from 'src/common/Entities/gpreport/table/FIRE_FCE_CABINET_DETAIL.entity';
import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { FireFceFormHead } from 'src/common/Entities/gpreport/table/FIRE_FCE_FORM_HEAD.entity';
import { FireFceHeadKeyDto } from './dto/fire-fce-key.dto';

@Injectable()
export class FireFceFormHeadRepository extends BaseRepository {
    constructor(@InjectDataSource('mitsuConnection') source: DataSource) {
        super(source);
    }

    async search(where: Partial<FireFceFormHead>, page: number, limit: number) {
        const [data, total] = await this.getRepository(FireFceFormHead).findAndCount({
            where,
            order: { NFRMNO: 'ASC', VORGNO: 'ASC', CYEAR: 'ASC', CYEAR2: 'ASC', NRUNNO: 'ASC' },
            skip: (page - 1) * limit,
            take: limit,
        });
        return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
    }

    findOne(key: FireFceHeadKeyDto) {
        return this.getRepository(FireFceFormHead).findOneBy(key);
    }

    async hasDetails(key: FireFceHeadKeyDto) {
        return await this.getRepository(FireFceFdcDetail).existsBy(key)
            || await this.getRepository(FireFceCabinetDetail).existsBy(key);
    }

    insert(data: FireFceFormHead) {
        return this.getRepository(FireFceFormHead).insert(data);
    }

    update(key: FireFceHeadKeyDto, data: Partial<FireFceFormHead>) {
        return this.getRepository(FireFceFormHead).update(key, data);
    }

    delete(key: FireFceHeadKeyDto) {
        return this.getRepository(FireFceFormHead).delete(key);
    }
}
