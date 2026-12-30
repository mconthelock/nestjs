import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, In } from 'typeorm';
import { BaseRepository } from 'src/common/repositories/base-repository';
import {
    PurchaseRequisition,
    PurchaseRequisitionStatus,
} from 'src/common/Entities/pursys/table/PURCHASE_REQUISITIONS.entity';
import { PurchaseRequisitionItem } from 'src/common/Entities/pursys/table/PURCHASE_REQUISITION_ITEMS.entity';
import { PurchaseRequisitionLog } from 'src/common/Entities/pursys/table/PURCHASE_REQUISITION_LOGS.entity';
import { Quotation } from 'src/common/Entities/pursys/table/QUOTATIONS.entity';
import { BudgetLine } from 'src/common/Entities/pursys/table/BUDGET_LINES.entity';
import { FORMMST } from 'src/common/Entities/webform/table/FORMMST.entity';
import { FORM } from 'src/common/Entities/webform/table/FORM.entity';
import { FLOW } from 'src/common/Entities/webform/table/FLOW.entity';
import { QueryPurchaseRequisitionDto } from './dto/query-purchase-requisition.dto';

export interface WebformKey {
    NFRMNO: number;
    VORGNO: string;
    CYEAR: string;
    CYEAR2: string;
    NRUNNO: number;
}

@Injectable()
export class PurchaseRequisitionsRepository extends BaseRepository {
    constructor(@InjectDataSource('mitsuConnection') ds: DataSource) {
        super(ds);
    }

    async findAll(
        query: QueryPurchaseRequisitionDto = {},
    ): Promise<PurchaseRequisition[]> {
        const qb = this.getRepository(PurchaseRequisition)
            .createQueryBuilder('pr')
            .leftJoinAndSelect('pr.items', 'item');

        if (query.status) {
            qb.andWhere('pr.STATUS = :status', { status: query.status });
        }
        if (query.approvalGroup) {
            qb.andWhere('pr.CURRENT_APPROVAL_GROUP = :approvalGroup', {
                approvalGroup: query.approvalGroup,
            });
        }
        if (query.requesterEmpno?.trim()) {
            qb.andWhere('pr.REQUESTER_EMPNO = :requesterEmpno', {
                requesterEmpno: query.requesterEmpno.trim(),
            });
        }
        if (query.vendorCode?.trim()) {
            qb.andWhere('pr.VENDOR_CODE = :vendorCode', {
                vendorCode: query.vendorCode.trim(),
            });
        }
        if (query.quotationId !== undefined) {
            qb.andWhere('pr.QUOTATION_ID = :quotationId', {
                quotationId: query.quotationId,
            });
        }
        if (query.costCenterId?.trim()) {
            qb.andWhere('pr.COST_CENTER_ID = :costCenterId', {
                costCenterId: query.costCenterId.trim(),
            });
        }
        if (query.divId?.trim()) {
            qb.andWhere('pr.DIV_ID = :divId', {
                divId: query.divId.trim(),
            });
        }
        if (query.deptId?.trim()) {
            qb.andWhere('pr.DEPT_ID = :deptId', {
                deptId: query.deptId.trim(),
            });
        }
        if (query.dateFrom?.trim()) {
            qb.andWhere('pr.PR_DATE >= :dateFrom', {
                dateFrom: query.dateFrom.trim(),
            });
        }
        if (query.dateTo?.trim()) {
            qb.andWhere('pr.PR_DATE <= :dateTo', {
                dateTo: query.dateTo.trim(),
            });
        }
        if (query.search?.trim()) {
            const term = `%${query.search.trim().toLowerCase()}%`;
            qb.andWhere(
                '(LOWER(pr.PR_NO) LIKE :term OR LOWER(pr.QUOTATION_NO) LIKE :term OR LOWER(pr.VENDOR_NAME) LIKE :term OR LOWER(pr.FORM_NO) LIKE :term OR LOWER(pr.PURPOSE) LIKE :term)',
                { term },
            );
        }

        return qb
            .orderBy('pr.CREATED_AT', 'DESC')
            .addOrderBy('pr.ID', 'DESC')
            .addOrderBy('item.LINE_NO', 'ASC')
            .getMany();
    }

    async findRelatedActivePrsForSplitCheck(params: {
        excludeId: number;
        quotationId: number;
        costCenterId: string;
        vendorCode: string;
        dateFrom: string;
        dateTo: string;
    }): Promise<PurchaseRequisition[]> {
        return this.getRepository(PurchaseRequisition)
            .createQueryBuilder('pr')
            .where('pr.ID != :excludeId', { excludeId: params.excludeId })
            .andWhere('pr.STATUS NOT IN (:...excludedStatuses)', {
                excludedStatuses: [
                    PurchaseRequisitionStatus.CANCELLED,
                    PurchaseRequisitionStatus.REJECTED,
                ],
            })
            .andWhere('pr.PR_DATE >= :dateFrom AND pr.PR_DATE <= :dateTo', {
                dateFrom: params.dateFrom,
                dateTo: params.dateTo,
            })
            .andWhere(
                '(pr.QUOTATION_ID = :quotationId OR (pr.COST_CENTER_ID = :costCenterId AND pr.VENDOR_CODE = :vendorCode))',
                {
                    quotationId: params.quotationId,
                    costCenterId: params.costCenterId,
                    vendorCode: params.vendorCode,
                },
            )
            .orderBy('pr.PR_DATE', 'DESC')
            .addOrderBy('pr.ID', 'DESC')
            .getMany();
    }

    async getKpiCounts(
        scope?:
            | string
            | {
                  requesterEmpno?: string;
                  costCenterId?: string;
                  divId?: string;
                  deptId?: string;
              },
    ): Promise<Record<string, number>> {
        const qb = this.getRepository(PurchaseRequisition)
            .createQueryBuilder('pr')
            .select('pr.STATUS', 'status')
            .addSelect('COUNT(pr.ID)', 'cnt')
            .groupBy('pr.STATUS');

        const filters =
            typeof scope === 'string'
                ? { requesterEmpno: scope }
                : scope || {};

        if (filters.requesterEmpno?.trim()) {
            qb.andWhere('pr.REQUESTER_EMPNO = :requesterEmpno', {
                requesterEmpno: filters.requesterEmpno.trim(),
            });
        }
        if (filters.costCenterId?.trim()) {
            qb.andWhere('pr.COST_CENTER_ID = :costCenterId', {
                costCenterId: filters.costCenterId.trim(),
            });
        }
        if (filters.divId?.trim()) {
            qb.andWhere('pr.DIV_ID = :divId', {
                divId: filters.divId.trim(),
            });
        }
        if (filters.deptId?.trim()) {
            qb.andWhere('pr.DEPT_ID = :deptId', {
                deptId: filters.deptId.trim(),
            });
        }

        const rows = await qb.getRawMany<{ status: string; cnt: string }>();
        const counts: Record<string, number> = {
            TOTAL: 0,
            [PurchaseRequisitionStatus.DRAFT]: 0,
            [PurchaseRequisitionStatus.PENDING_APPROVAL]: 0,
            [PurchaseRequisitionStatus.RETURNED]: 0,
            [PurchaseRequisitionStatus.APPROVED]: 0,
            [PurchaseRequisitionStatus.REJECTED]: 0,
            [PurchaseRequisitionStatus.CANCELLED]: 0,
            [PurchaseRequisitionStatus.CONVERTED_TO_PO]: 0,
        };
        for (const r of rows) {
            const count = Number(r.cnt ?? 0);
            counts[r.status] = count;
            counts.TOTAL += count;
        }
        return counts;
    }

    async findById(id: number): Promise<PurchaseRequisition | null> {
        return this.getRepository(PurchaseRequisition).findOne({
            where: { ID: id },
            relations: [
                'quotation',
                'items',
                'items.budgetLine',
                'items.budgetLine.category',
                'items.budgetLine.plan',
                'logs',
            ],
            order: {
                items: { LINE_NO: 'ASC' },
                logs: { CREATED_AT: 'DESC' },
            },
        });
    }

    async findByFormKey(key: WebformKey): Promise<PurchaseRequisition | null> {
        return this.getRepository(PurchaseRequisition).findOne({
            where: {
                FORM_NFRMNO: key.NFRMNO,
                FORM_VORGNO: key.VORGNO,
                FORM_CYEAR: key.CYEAR,
                FORM_CYEAR2: key.CYEAR2,
                FORM_NRUNNO: key.NRUNNO,
            },
            relations: [
                'quotation',
                'items',
                'items.budgetLine',
                'items.budgetLine.category',
                'items.budgetLine.plan',
                'logs',
            ],
            order: {
                items: { LINE_NO: 'ASC' },
                logs: { CREATED_AT: 'DESC' },
            },
        });
    }

    async generateNextPrNo(prDateIso: string): Promise<string> {
        const yyyymm = prDateIso.replace(/-/g, '').slice(0, 6);
        const prefix = `PR-${yyyymm}-`;
        const latest = await this.getRepository(PurchaseRequisition)
            .createQueryBuilder('pr')
            .select('pr.PR_NO', 'prNo')
            .where('pr.PR_NO LIKE :prefix', { prefix: `${prefix}%` })
            .orderBy('pr.PR_NO', 'DESC')
            .limit(1)
            .getRawOne<{ prNo?: string }>();

        let nextSeq = 1;
        if (latest?.prNo) {
            const suffix = latest.prNo.slice(prefix.length);
            const parsed = Number.parseInt(suffix, 10);
            if (!Number.isNaN(parsed) && parsed >= 1) {
                nextSeq = parsed + 1;
            }
        }
        return `${prefix}${String(nextSeq).padStart(4, '0')}`;
    }

    async saveHeader(
        data: Partial<PurchaseRequisition>,
    ): Promise<PurchaseRequisition> {
        const repo = this.getRepository(PurchaseRequisition);
        return repo.save(repo.create(data));
    }

    async replaceItems(
        prId: number,
        items: Partial<PurchaseRequisitionItem>[],
    ): Promise<PurchaseRequisitionItem[]> {
        const repo = this.getRepository(PurchaseRequisitionItem);
        await repo.delete({ PR_ID: prId });
        if (items.length === 0) {
            return [];
        }
        return repo.save(
            items.map((item) => repo.create({ ...item, PR_ID: prId })),
        );
    }

    async addLog(
        data: Partial<PurchaseRequisitionLog>,
    ): Promise<PurchaseRequisitionLog> {
        const repo = this.getRepository(PurchaseRequisitionLog);
        return repo.save(repo.create(data));
    }

    async findQuotationWithItems(quotationId: number): Promise<Quotation | null> {
        return this.getRepository(Quotation).findOne({
            where: { ID: quotationId },
            relations: ['items', 'items.product'],
        });
    }

    async findBudgetLinesByIds(ids: number[]): Promise<BudgetLine[]> {
        const uniqueIds = Array.from(new Set(ids));
        if (uniqueIds.length === 0) {
            return [];
        }
        return this.getRepository(BudgetLine).find({
            where: { ID: In(uniqueIds) },
            relations: ['plan', 'category'],
        });
    }

    async findFormMasterByVaname(vaname: string): Promise<FORMMST | null> {
        return this.getRepository(FORMMST).findOne({
            where: { VANAME: vaname, CSTATUS: '1' },
        });
    }

    async findFormRow(key: WebformKey): Promise<FORM | null> {
        return this.getRepository(FORM).findOne({
            where: {
                NFRMNO: key.NFRMNO,
                VORGNO: key.VORGNO,
                CYEAR: key.CYEAR,
                CYEAR2: key.CYEAR2,
                NRUNNO: key.NRUNNO,
            },
        });
    }

    async findFlowRows(key: WebformKey): Promise<FLOW[]> {
        return this.getRepository(FLOW).find({
            where: {
                NFRMNO: key.NFRMNO,
                VORGNO: key.VORGNO,
                CYEAR: key.CYEAR,
                CYEAR2: key.CYEAR2,
                NRUNNO: key.NRUNNO,
            },
        });
    }

    async saveFlowRows(rows: Partial<FLOW>[]): Promise<FLOW[]> {
        if (rows.length === 0) {
            return [];
        }
        const repo = this.getRepository(FLOW);
        return repo.save(rows.map((row) => repo.create(row)));
    }

    async deleteFlowStepsByExtData(
        key: WebformKey,
        extDataList: string[],
    ): Promise<void> {
        if (extDataList.length === 0) {
            return;
        }
        await this.getRepository(FLOW)
            .createQueryBuilder()
            .delete()
            .from(FLOW)
            .where('NFRMNO = :nfrmno', { nfrmno: key.NFRMNO })
            .andWhere('VORGNO = :vorgno', { vorgno: key.VORGNO })
            .andWhere('CYEAR = :cyear', { cyear: key.CYEAR })
            .andWhere('CYEAR2 = :cyear2', { cyear2: key.CYEAR2 })
            .andWhere('NRUNNO = :nrunno', { nrunno: key.NRUNNO })
            .andWhere('CEXTDATA IN (:...extDataList)', { extDataList })
            .execute();
    }

    async updateFlowNextStep(
        key: WebformKey,
        stepNo: string,
        nextStepNo: string,
    ): Promise<void> {
        await this.getRepository(FLOW)
            .createQueryBuilder()
            .update(FLOW)
            .set({ CSTEPNEXTNO: nextStepNo })
            .where('NFRMNO = :nfrmno', { nfrmno: key.NFRMNO })
            .andWhere('VORGNO = :vorgno', { vorgno: key.VORGNO })
            .andWhere('CYEAR = :cyear', { cyear: key.CYEAR })
            .andWhere('CYEAR2 = :cyear2', { cyear2: key.CYEAR2 })
            .andWhere('NRUNNO = :nrunno', { nrunno: key.NRUNNO })
            .andWhere('CSTEPNO = :stepNo', { stepNo })
            .execute();
    }

    async markItemsOrderedQtyFull(prId: number): Promise<void> {
        await this.getRepository(PurchaseRequisitionItem)
            .createQueryBuilder()
            .update(PurchaseRequisitionItem)
            .set({ PO_ORDERED_QTY: () => 'QUANTITY' })
            .where('PR_ID = :prId', { prId })
            .execute();
    }
}
