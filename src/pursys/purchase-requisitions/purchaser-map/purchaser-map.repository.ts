import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { PurchaserCostCenterMap } from 'src/common/Entities/pursys/table/PURCHASER_COST_CENTER_MAP.entity';
import { QueryPurchaserMapDto } from './dto/query-purchaser-map.dto';

@Injectable()
export class PurchaserMapRepository extends BaseRepository {
    constructor(@InjectDataSource('mitsuConnection') ds: DataSource) {
        super(ds);
    }

    async findAll(
        query: QueryPurchaserMapDto = {},
    ): Promise<PurchaserCostCenterMap[]> {
        const repo = this.getRepository(PurchaserCostCenterMap);
        const qb = repo.createQueryBuilder('m');

        const includeInactive =
            query.includeInactive === 'true' || query.includeInactive === '1';
        if (!includeInactive) {
            qb.andWhere('m.IS_ACTIVE = :active', { active: 1 });
        }

        if (query.costCenterId?.trim()) {
            qb.andWhere('m.COST_CENTER_ID = :costCenterId', {
                costCenterId: query.costCenterId.trim(),
            });
        }

        if (query.purchaserEmpno?.trim()) {
            qb.andWhere('m.PURCHASER_EMPNO = :purchaserEmpno', {
                purchaserEmpno: query.purchaserEmpno.trim(),
            });
        }

        return qb
            .orderBy('m.COST_CENTER_ID', 'ASC')
            .addOrderBy('m.STEP_ORDER', 'ASC')
            .addOrderBy('m.IS_PRIMARY', 'DESC')
            .addOrderBy('m.ID', 'ASC')
            .getMany();
    }

    async findById(id: number): Promise<PurchaserCostCenterMap | null> {
        return this.getRepository(PurchaserCostCenterMap).findOne({
            where: { ID: id },
        });
    }

    async findByUniqueKey(
        costCenterId: string,
        purchaserEmpno: string,
        stepOrder: number,
    ): Promise<PurchaserCostCenterMap | null> {
        return this.getRepository(PurchaserCostCenterMap).findOne({
            where: {
                COST_CENTER_ID: costCenterId,
                PURCHASER_EMPNO: purchaserEmpno,
                STEP_ORDER: stepOrder,
            },
        });
    }

    async findActiveByCostCenter(
        costCenterId: string,
    ): Promise<PurchaserCostCenterMap[]> {
        return this.getRepository(PurchaserCostCenterMap).find({
            where: {
                COST_CENTER_ID: costCenterId,
                IS_ACTIVE: true,
            },
            order: { STEP_ORDER: 'ASC', IS_PRIMARY: 'DESC', ID: 'ASC' },
        });
    }

    async saveMapping(
        data: Partial<PurchaserCostCenterMap>,
    ): Promise<PurchaserCostCenterMap> {
        const repo = this.getRepository(PurchaserCostCenterMap);
        return repo.save(repo.create(data));
    }

    async deleteById(id: number): Promise<void> {
        await this.getRepository(PurchaserCostCenterMap).delete({ ID: id });
    }
}
