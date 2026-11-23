import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, FindOptionsWhere } from 'typeorm';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { FireCsFormHead } from 'src/common/Entities/gpreport/table/FIRE_CS_FORM_HEAD.entity';
import { FireCsFormHeadKeyDto } from './dto/fire-checksheet-key.dto';
import { SearchFireCsFormHeadDto } from './dto/search-fire-cs-form-head.dto';
import { transactionContext } from 'src/common/interceptors/transaction-context';
import { FireCsFormDetail } from 'src/common/Entities/gpreport/table/FIRE_CS_FORM_DETAIL.entity';
import { FireCsFormItem } from 'src/common/Entities/gpreport/table/FIRE_CS_FORM_ITEM.entity';
import { FireCsFormResult } from 'src/common/Entities/gpreport/table/FIRE_CS_FORM_RESULT.entity';
import { entityData } from './fire-checksheet.utils';

@Injectable()
export class FireCsFormHeadRepository extends BaseRepository {
    constructor(@InjectDataSource('mitsuConnection') dataSource: DataSource) {
        super(dataSource);
    }

    findPeriod({ TYPE_ID, FMONTH, FYEAR }: FireCsFormHead) {
        return this.getRepository(FireCsFormHead).findOne({ where: { TYPE_ID, FMONTH, FYEAR } });
    }

    saveUpload(head: FireCsFormHead, details: FireCsFormDetail[], items: FireCsFormItem[], results: FireCsFormResult[]) {
        const save = async () => {
            const existing = await this.findPeriod(head);
            if (existing) return { status: 'SKIP', head: existing };

            await this.getRepository(FireCsFormHead).insert(head);
            await this.getRepository(FireCsFormDetail).insert(details);
            if (items.length) await this.getRepository(FireCsFormItem).insert(items);
            const resultRepository = this.getRepository(FireCsFormResult);
            for (let start = 0; start < results.length; start += 100) {
                await resultRepository.insert(results.slice(start, start + 100));
            }
            return { status: 'CREATED', head };
        };
        const manager = this.manager;
        if (manager.queryRunner?.isTransactionActive) return save();
        return manager.transaction(txManager =>
            transactionContext.run({ ...transactionContext.getStore(), manager: txManager }, save),
        );
    }

    async search(query: SearchFireCsFormHeadDto) {
        const { page = 1, limit = 20, ...filters } = query;
        const [data, total] = await this.getRepository(FireCsFormHead).findAndCount({
            where: entityData<FindOptionsWhere<FireCsFormHead>>(filters, []),
            order: { NFRMNO: 'ASC', VORGNO: 'ASC', CYEAR: 'ASC', CYEAR2: 'ASC', NRUNNO: 'ASC' },
            skip: (page - 1) * limit,
            take: limit,
        });
        return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
    }

    findOne(key: FireCsFormHeadKeyDto) {
        return this.getRepository(FireCsFormHead).findOne({ where: key });
    }

    async create(data: FireCsFormHead) {
        await this.getRepository(FireCsFormHead).insert(data);
        return this.findOne({ NFRMNO: data.NFRMNO, VORGNO: data.VORGNO, CYEAR: data.CYEAR, CYEAR2: data.CYEAR2, NRUNNO: data.NRUNNO });
    }

    update(key: FireCsFormHeadKeyDto, data: Partial<FireCsFormHead>) {
        return this.getRepository(FireCsFormHead).update(key, data);
    }

    delete(key: FireCsFormHeadKeyDto) {
        return this.getRepository(FireCsFormHead).delete(key);
    }
}
