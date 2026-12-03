import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { FireFceCabinetDetail } from 'src/common/Entities/gpreport/table/FIRE_FCE_CABINET_DETAIL.entity';
import { FireFceDetailKeyDto } from './dto/fire-fce-key.dto';
import { FireFceFormHead } from 'src/common/Entities/gpreport/table/FIRE_FCE_FORM_HEAD.entity';
import { FireFceHeadKeyDto } from './dto/fire-fce-key.dto';

@Injectable()
export class FireFceCabinetDetailRepository extends BaseRepository {
    constructor(@InjectDataSource('mitsuConnection') source: DataSource) {
        super(source);
    }

    async search(where: Partial<FireFceCabinetDetail>, page: number, limit: number) {
        const [data, total] = await this.getRepository(FireFceCabinetDetail).findAndCount({
            where,
            order: { NFRMNO: 'ASC', VORGNO: 'ASC', CYEAR: 'ASC', CYEAR2: 'ASC', NRUNNO: 'ASC', DID: 'ASC' },
            skip: (page - 1) * limit,
            take: limit,
        });
        return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
    }

    findOne(key: FireFceDetailKeyDto) {
        return this.getRepository(FireFceCabinetDetail).findOneBy(key);
    }

    insert(data: FireFceCabinetDetail) {
        return this.getRepository(FireFceCabinetDetail).insert(data);
    }

    update(key: FireFceDetailKeyDto, data: Partial<FireFceCabinetDetail>) {
        return this.getRepository(FireFceCabinetDetail).update(key, data);
    }

    delete(key: FireFceDetailKeyDto) {
        return this.getRepository(FireFceCabinetDetail).delete(key);
    }

    findHead(key: FireFceHeadKeyDto) {
        return this.getRepository(FireFceFormHead).findOneBy(key);
    }
}
