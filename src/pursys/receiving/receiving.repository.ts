import { Injectable, Optional } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { BaseRepository } from 'src/common/repositories/base-repository';
import {
    BudgetRefDocType,
    BudgetTransaction,
    BudgetTxType,
} from 'src/common/Entities/pursys/table/BUDGET_TRANSACTIONS.entity';
import {
    PoReceivingTransaction,
    ReceivingHandoverStatus,
} from 'src/common/Entities/pursys/table/PO_RECEIVING_TRANSACTIONS.entity';
import { PoReceivingSyncWatermark } from 'src/common/Entities/pursys/table/PO_RECEIVING_SYNC_WATERMARKS.entity';
import { PurchaseRequisition } from 'src/common/Entities/pursys/table/PURCHASE_REQUISITIONS.entity';
import {
    ClaimSlipRecord,
    ScmClaimsClientService,
} from '../claims/scm-claims-client.service';

export interface ReceivingSearchFilter {
    dateFrom?: string;
    dateTo?: string;
    sourceSystem?: string;
    warehouseCode?: string;
    handoverStatus?: string;
    poStatus?: number | string;
    deptCode?: string;
    keyword?: string;
    page?: number;
    limit?: number;
}

@Injectable()
export class ReceivingRepository extends BaseRepository {
    constructor(
        @InjectDataSource('mitsuConnection') ds: DataSource,
        @Optional() private readonly scmClaimsClient?: ScmClaimsClientService,
    ) {
        super(ds);
    }

    findById(id: number): Promise<PoReceivingTransaction | null> {
        return this.getRepository(PoReceivingTransaction).findOne({
            where: { ID: id },
        });
    }

    findBySourceKey(
        sourceSystem: string,
        sourceTxId: string,
    ): Promise<PoReceivingTransaction | null> {
        return this.getRepository(PoReceivingTransaction).findOne({
            where: {
                SOURCE_SYSTEM: sourceSystem,
                SOURCE_TX_ID: sourceTxId,
            },
        });
    }

    findByPoNo(poNo: string): Promise<PoReceivingTransaction[]> {
        return this.getRepository(PoReceivingTransaction).find({
            where: { PO_NO: poNo },
            order: { RECEIVED_AT: 'ASC', ID: 'ASC' },
        });
    }

    findByOrdId(ordId: number): Promise<PoReceivingTransaction[]> {
        return this.getRepository(PoReceivingTransaction).find({
            where: { ORD_ID: ordId },
            order: { RECEIVED_AT: 'ASC', ID: 'ASC' },
        });
    }

    async saveTransaction(
        data: Partial<PoReceivingTransaction>,
    ): Promise<PoReceivingTransaction> {
        const repo = this.getRepository(PoReceivingTransaction);
        const entity = repo.create(data);
        return repo.save(entity);
    }

    async updatePoStatusForOrder(ordId: number, poStatus: number): Promise<void> {
        await this.getRepository(PoReceivingTransaction)
            .createQueryBuilder()
            .update(PoReceivingTransaction)
            .set({ PO_STATUS: poStatus })
            .where('ORD_ID = :ordId', { ordId })
            .execute();
    }

    async search(filter: ReceivingSearchFilter = {}) {
        const page = Math.max(1, Number(filter.page) || 1);
        const limit = Math.min(500, Math.max(1, Number(filter.limit) || 50));

        const qb = this.getRepository(PoReceivingTransaction)
            .createQueryBuilder('tx')
            .orderBy('tx.RECEIVED_AT', 'DESC')
            .addOrderBy('tx.ID', 'DESC');

        if (filter.dateFrom) {
            qb.andWhere('tx.RECEIVED_AT >= :dateFrom', {
                dateFrom: new Date(`${filter.dateFrom}T00:00:00`),
            });
        }
        if (filter.dateTo) {
            qb.andWhere('tx.RECEIVED_AT <= :dateTo', {
                dateTo: new Date(`${filter.dateTo}T23:59:59`),
            });
        }
        if (filter.sourceSystem) {
            qb.andWhere('tx.SOURCE_SYSTEM = :sourceSystem', {
                sourceSystem: filter.sourceSystem,
            });
        }
        if (filter.warehouseCode) {
            qb.andWhere('tx.WAREHOUSE_CODE = :warehouseCode', {
                warehouseCode: filter.warehouseCode,
            });
        }
        if (filter.handoverStatus) {
            qb.andWhere('tx.HANDOVER_STATUS = :handoverStatus', {
                handoverStatus: filter.handoverStatus,
            });
        }
        if (
            filter.poStatus !== undefined &&
            filter.poStatus !== null &&
            String(filter.poStatus).trim() !== ''
        ) {
            qb.andWhere('tx.PO_STATUS = :poStatus', {
                poStatus: Number(filter.poStatus),
            });
        }
        if (filter.deptCode) {
            qb.andWhere('tx.DEPT_CODE = :deptCode', {
                deptCode: filter.deptCode,
            });
        }
        if (filter.keyword && filter.keyword.trim()) {
            const kw = `%${filter.keyword.trim().toUpperCase()}%`;
            qb.andWhere(
                '(UPPER(tx.PO_NO) LIKE :kw OR UPPER(tx.ITEM_CODE) LIKE :kw OR UPPER(tx.INVOICE_NO) LIKE :kw OR UPPER(tx.PR_NO) LIKE :kw OR UPPER(tx.VENDOR_NAME) LIKE :kw)',
                { kw },
            );
        }

        const [data, total] = await qb
            .skip((page - 1) * limit)
            .take(limit)
            .getManyAndCount();

        return {
            data,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit) || 1,
            },
        };
    }

    async getKpis(deptCode?: string) {
        const now = new Date();
        const startOfDay = new Date(
            now.getFullYear(),
            now.getMonth(),
            now.getDate(),
            0,
            0,
            0,
            0,
        );
        const startOfMonth = new Date(
            now.getFullYear(),
            now.getMonth(),
            1,
            0,
            0,
            0,
            0,
        );

        const baseQb = () => {
            const qb = this.getRepository(PoReceivingTransaction).createQueryBuilder('tx');
            if (deptCode) {
                qb.andWhere('tx.DEPT_CODE = :deptCode', { deptCode });
            }
            return qb;
        };

        const [
            arrivedToday,
            arrivedThisMonth,
            readyForWithdrawal,
            poPartialRaw,
            poClosedRaw,
            qcClaimOpen,
        ] = await Promise.all([
            baseQb()
                .andWhere('tx.RECEIVED_AT >= :startOfDay', { startOfDay })
                .getCount(),
            baseQb()
                .andWhere('tx.RECEIVED_AT >= :startOfMonth', { startOfMonth })
                .getCount(),
            baseQb()
                .andWhere('tx.HANDOVER_STATUS = :readyStatus', {
                    readyStatus: ReceivingHandoverStatus.READY_FOR_ISSUE,
                })
                .getCount(),
            baseQb()
                .select('COUNT(DISTINCT tx.PO_NO)', 'cnt')
                .andWhere('(tx.PO_STATUS IS NULL OR tx.PO_STATUS <> 6)')
                .getRawOne<{ cnt: string | number }>(),
            baseQb()
                .select('COUNT(DISTINCT tx.PO_NO)', 'cnt')
                .andWhere('tx.PO_STATUS = 6')
                .getRawOne<{ cnt: string | number }>(),
            this.countOpenClaims(deptCode),
        ]);

        return {
            arrivedToday,
            arrivedThisMonth,
            readyForWithdrawal,
            poPartial: Number(poPartialRaw?.cnt ?? 0),
            poClosed: Number(poClosedRaw?.cnt ?? 0),
            qcClaimOpen,
        };
    }

    async countOpenClaims(_deptCode?: string): Promise<number> {
        if (!this.scmClaimsClient) return 0;
        return this.scmClaimsClient.countOpenClaims().catch(() => 0);
    }

    async findClaimsByOrdId(ordId: number): Promise<ClaimSlipRecord[]> {
        if (!this.scmClaimsClient) return [];
        return this.scmClaimsClient.getOrderClaims(ordId).catch(() => []);
    }

    async findOpenClaimsByOrdIds(ordIds: number[]): Promise<ClaimSlipRecord[]> {
        if (!ordIds.length || !this.scmClaimsClient) return [];
        return this.scmClaimsClient
            .getClaimsByOrderIds(ordIds, true)
            .catch(() => []);
    }

    async getOpenClaimsSummaryByOrdId(ordId: number): Promise<{
        openRejectByLine: Map<number, number>;
        hasOpenClaims: boolean;
        openClaims: ClaimSlipRecord[];
    }> {
        if (!this.scmClaimsClient) {
            return {
                openRejectByLine: new Map(),
                hasOpenClaims: false,
                openClaims: [],
            };
        }
        return this.scmClaimsClient
            .getOpenRejectSummaryByOrdId(ordId)
            .catch(() => ({
                openRejectByLine: new Map(),
                hasOpenClaims: false,
                openClaims: [],
            }));
    }

    getWatermark(sourceSystem: string): Promise<PoReceivingSyncWatermark | null> {
        return this.getRepository(PoReceivingSyncWatermark).findOne({
            where: { SOURCE_SYSTEM: sourceSystem },
        });
    }

    async saveWatermark(
        data: Partial<PoReceivingSyncWatermark>,
    ): Promise<PoReceivingSyncWatermark> {
        const repo = this.getRepository(PoReceivingSyncWatermark);
        const entity = repo.create(data);
        return repo.save(entity);
    }

    findPrByNo(prNo: string): Promise<PurchaseRequisition | null> {
        return this.getRepository(PurchaseRequisition).findOne({
            where: { PR_NO: prNo },
        });
    }

    /**
     * 4A.3: บันทึก BUDGET_TRANSACTIONS (REF_DOC_TYPE='GR', TX_TYPE='ACTUAL')
     * สำหรับ Indirect PO ที่มี Budget Commitment อยู่แล้ว (Idempotent ด้วย grDocNo)
     */
    async recordIndirectPoGrBudgetActual(params: {
        poNo: string;
        grDocNo: string;
        refLineNo?: number | null;
        amount: number;
        currency?: string | null;
        actorEmpNo?: string | null;
        txDate?: Date;
    }): Promise<BudgetTransaction | null> {
        const amount = Number(Number(params.amount || 0).toFixed(2));
        if (amount <= 0) return null;

        const btxRepo = this.getRepository(BudgetTransaction);

        const existing = await btxRepo.findOne({
            where: {
                REF_DOC_TYPE: BudgetRefDocType.GR,
                REF_DOC_NO: params.grDocNo,
            },
        });
        if (existing) {
            return existing;
        }

        const poCommitments = await btxRepo.find({
            where: {
                REF_DOC_TYPE: BudgetRefDocType.PO,
                REF_DOC_NO: params.poNo,
                TX_TYPE: BudgetTxType.COMMITMENT,
            },
            order: { ID: 'DESC' },
        });
        if (!poCommitments.length) {
            return null;
        }

        const baseTx = poCommitments[0];
        const exchangeRate = Number(baseTx.EXCHANGE_RATE || 1) || 1;
        const amountThb = Number((amount * exchangeRate).toFixed(2));
        const txDate = (params.txDate || new Date()).toISOString().slice(0, 10);

        const actual = btxRepo.create({
            BUDGET_LINE_ID: baseTx.BUDGET_LINE_ID,
            REF_DOC_TYPE: BudgetRefDocType.GR,
            REF_DOC_NO: params.grDocNo,
            REF_LINE_NO: params.refLineNo ?? baseTx.REF_LINE_NO ?? null,
            TX_TYPE: BudgetTxType.ACTUAL,
            AMOUNT_THB: amountThb,
            ORIG_CURRENCY: params.currency || baseTx.ORIG_CURRENCY || 'THB',
            ORIG_AMOUNT: amount,
            EXCHANGE_RATE: exchangeRate,
            CONSUMER_DIV_ID: baseTx.CONSUMER_DIV_ID ?? null,
            CONSUMER_DEPT_ID: baseTx.CONSUMER_DEPT_ID ?? null,
            CONSUMER_COST_CENTER_ID: baseTx.CONSUMER_COST_CENTER_ID,
            IS_OVER_BUDGET_WARN: false,
            TX_DATE: txDate,
            CREATED_BY: params.actorEmpNo || 'WH_SYSTEM',
        });

        return btxRepo.save(actual);
    }
}
