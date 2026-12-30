import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { Quotation, QuotationStatus } from 'src/common/Entities/pursys/table/QUOTATIONS.entity';
import { QuotationItem } from 'src/common/Entities/pursys/table/QUOTATION_ITEMS.entity';
import { QuotationQueryDto } from './dto/quotation-query.dto';

@Injectable()
export class QuotationsRepository extends BaseRepository {
    constructor(@InjectDataSource('mitsuConnection') ds: DataSource) {
        super(ds);
    }

    async findById(id: number): Promise<Quotation | null> {
        return this.getRepository(Quotation).findOne({
            where: { ID: id },
            relations: ['items', 'items.product'],
            order: { items: { ID: 'ASC' } },
        });
    }

    async findByNoAndVendor(
        quotationNo: string,
        vendorCode: string,
    ): Promise<Quotation | null> {
        return this.getRepository(Quotation).findOne({
            where: { QUOTATION_NO: quotationNo, VENDOR_CODE: vendorCode },
        });
    }

    async search(query: QuotationQueryDto): Promise<Quotation[]> {
        const qb = this.getRepository(Quotation)
            .createQueryBuilder('q')
            .leftJoinAndSelect('q.items', 'item')
            .orderBy('q.ID', 'DESC');

        if (query.VENDOR_CODE?.trim()) {
            qb.andWhere('q.VENDOR_CODE = :vendorCode', {
                vendorCode: query.VENDOR_CODE.trim(),
            });
        }
        if (query.STATUS) {
            qb.andWhere('q.STATUS = :status', { status: query.STATUS });
        }
        if (query.DEPT_CODE?.trim()) {
            qb.andWhere('q.DEPT_CODE = :deptCode', {
                deptCode: query.DEPT_CODE.trim(),
            });
        }
        if (query.VALID_FROM) {
            qb.andWhere('q.VALID_TO >= :validFrom', { validFrom: query.VALID_FROM });
        }
        if (query.VALID_TO) {
            qb.andWhere('q.VALID_FROM <= :validTo', { validTo: query.VALID_TO });
        }
        if (query.keyword?.trim()) {
            const kw = `%${query.keyword.trim().toLowerCase()}%`;
            qb.andWhere(
                '(LOWER(q.QUOTATION_NO) LIKE :kw OR LOWER(q.VENDOR_CODE) LIKE :kw OR LOWER(COALESCE(q.VENDOR_NAME, \'\')) LIKE :kw)',
                { kw },
            );
        }

        return qb.getMany();
    }

    async saveQuotation(data: Partial<Quotation>): Promise<Quotation> {
        const repo = this.getRepository(Quotation);
        const entity = repo.create(data);
        return repo.save(entity);
    }

    async replaceItems(
        quotationId: number,
        items: Partial<QuotationItem>[],
    ): Promise<QuotationItem[]> {
        const repo = this.getRepository(QuotationItem);
        await repo.delete({ QUOTATION_ID: quotationId });
        if (!items.length) {
            return [];
        }
        const entities = items.map((item) =>
            repo.create({
                ...item,
                QUOTATION_ID: quotationId,
            }),
        );
        return repo.save(entities);
    }

    async deleteQuotation(id: number): Promise<void> {
        await this.getRepository(Quotation).delete({ ID: id });
    }

    async expirePastDueQuotations(todayIso: string): Promise<number> {
        const result = await this.getRepository(Quotation)
            .createQueryBuilder()
            .update(Quotation)
            .set({ STATUS: QuotationStatus.EXPIRED })
            .where('STATUS = :approved', { approved: QuotationStatus.APPROVED })
            .andWhere('VALID_TO < :today', { today: todayIso })
            .execute();
        return result.affected ?? 0;
    }
}
