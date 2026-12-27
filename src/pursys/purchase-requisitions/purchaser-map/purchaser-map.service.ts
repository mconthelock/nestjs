import {
    BadRequestException,
    ConflictException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import {
    PurchaserApprovalMode,
    PurchaserApproverType,
    PurchaserCostCenterMap,
} from 'src/common/Entities/pursys/table/PURCHASER_COST_CENTER_MAP.entity';
import { PurchaserMapRepository } from './purchaser-map.repository';
import { CreatePurchaserMapDto } from './dto/create-purchaser-map.dto';
import { UpdatePurchaserMapDto } from './dto/update-purchaser-map.dto';
import { QueryPurchaserMapDto } from './dto/query-purchaser-map.dto';

export const DEFAULT_PURCHASER_COST_CENTER = '*';

@Injectable()
export class PurchaserMapService {
    constructor(private readonly repo: PurchaserMapRepository) {}

    private validateFields(data: {
        APPROVER_TYPE: PurchaserApproverType;
        PURCHASER_EMPNO?: string | null;
        APPROVER_ORG_ID?: string | null;
        APPROVER_POS_NO?: string | null;
        MIN_AMOUNT_THB?: number;
        MAX_AMOUNT_THB?: number | null;
    }): void {
        const minAmt = Number(data.MIN_AMOUNT_THB ?? 0);
        if (
            data.MAX_AMOUNT_THB !== null &&
            data.MAX_AMOUNT_THB !== undefined &&
            Number(data.MAX_AMOUNT_THB) <= minAmt
        ) {
            throw new BadRequestException(
                `MAX_AMOUNT_THB (${data.MAX_AMOUNT_THB}) must be greater than MIN_AMOUNT_THB (${minAmt})`,
            );
        }

        if (data.APPROVER_TYPE === PurchaserApproverType.EMPNO) {
            if (!data.PURCHASER_EMPNO?.trim()) {
                throw new BadRequestException(
                    'PURCHASER_EMPNO is required when APPROVER_TYPE is EMPNO',
                );
            }
        } else if (data.APPROVER_TYPE === PurchaserApproverType.ORG_POS) {
            if (!data.APPROVER_ORG_ID?.trim() || !data.APPROVER_POS_NO?.trim()) {
                throw new BadRequestException(
                    'APPROVER_ORG_ID and APPROVER_POS_NO are required when APPROVER_TYPE is ORG_POS',
                );
            }
        } else if (data.APPROVER_TYPE === PurchaserApproverType.ORG_TREE_MGR) {
            if (!data.APPROVER_POS_NO?.trim()) {
                throw new BadRequestException(
                    'APPROVER_POS_NO is required when APPROVER_TYPE is ORG_TREE_MGR (e.g. 30 for SEM, 21 for DEM)',
                );
            }
        }
    }

    async findAll(
        query: QueryPurchaserMapDto = {},
    ): Promise<PurchaserCostCenterMap[]> {
        return this.repo.findAll(query);
    }

    async findOne(id: number): Promise<PurchaserCostCenterMap> {
        const record = await this.repo.findById(id);
        if (!record) {
            throw new NotFoundException(`Purchaser mapping #${id} not found`);
        }
        return record;
    }

    async create(dto: CreatePurchaserMapDto): Promise<PurchaserCostCenterMap> {
        const costCenterId = dto.COST_CENTER_ID.trim();
        const approverType = dto.APPROVER_TYPE ?? PurchaserApproverType.EMPNO;
        const purchaserEmpno =
            approverType === PurchaserApproverType.EMPNO
                ? dto.PURCHASER_EMPNO?.trim() || null
                : null;
        const approverOrgId =
            approverType === PurchaserApproverType.ORG_POS
                ? dto.APPROVER_ORG_ID?.trim() || null
                : null;
        const approverPosNo =
            approverType === PurchaserApproverType.ORG_POS ||
            approverType === PurchaserApproverType.ORG_TREE_MGR
                ? dto.APPROVER_POS_NO?.trim() || null
                : null;
        const stepOrder = dto.STEP_ORDER ?? 1;

        this.validateFields({
            APPROVER_TYPE: approverType,
            PURCHASER_EMPNO: purchaserEmpno,
            APPROVER_ORG_ID: approverOrgId,
            APPROVER_POS_NO: approverPosNo,
            MIN_AMOUNT_THB: dto.MIN_AMOUNT_THB ?? 0,
            MAX_AMOUNT_THB: dto.MAX_AMOUNT_THB ?? null,
        });

        if (approverType === PurchaserApproverType.EMPNO && purchaserEmpno) {
            const existing = await this.repo.findByUniqueKey(
                costCenterId,
                purchaserEmpno,
                stepOrder,
            );
            if (existing) {
                throw new ConflictException(
                    `Purchaser '${purchaserEmpno}' is already mapped to cost center '${costCenterId}' at step ${stepOrder}`,
                );
            }
        }

        return this.repo.saveMapping({
            COST_CENTER_ID: costCenterId,
            APPROVER_TYPE: approverType,
            PURCHASER_EMPNO: purchaserEmpno,
            APPROVER_ORG_ID: approverOrgId,
            APPROVER_POS_NO: approverPosNo,
            STEP_ORDER: stepOrder,
            MIN_AMOUNT_THB: dto.MIN_AMOUNT_THB ?? 0,
            MAX_AMOUNT_THB: dto.MAX_AMOUNT_THB ?? null,
            ROLE_LABEL: dto.ROLE_LABEL?.trim() || null,
            APPROVAL_MODE:
                dto.APPROVAL_MODE ?? PurchaserApprovalMode.ANY_IN_GROUP,
            IS_PRIMARY: dto.IS_PRIMARY ?? true,
            IS_ACTIVE: dto.IS_ACTIVE ?? true,
            CREATED_BY: dto.CREATED_BY?.trim() || null,
            UPDATED_BY: dto.CREATED_BY?.trim() || null,
        });
    }

    async update(
        id: number,
        dto: UpdatePurchaserMapDto,
    ): Promise<PurchaserCostCenterMap> {
        const existing = await this.findOne(id);
        const costCenterId =
            dto.COST_CENTER_ID !== undefined
                ? dto.COST_CENTER_ID.trim()
                : existing.COST_CENTER_ID;
        const approverType = dto.APPROVER_TYPE ?? existing.APPROVER_TYPE;
        const purchaserEmpno =
            approverType === PurchaserApproverType.EMPNO
                ? (dto.PURCHASER_EMPNO !== undefined
                      ? dto.PURCHASER_EMPNO?.trim() || null
                      : existing.PURCHASER_EMPNO)
                : null;
        const approverOrgId =
            approverType === PurchaserApproverType.ORG_POS
                ? (dto.APPROVER_ORG_ID !== undefined
                      ? dto.APPROVER_ORG_ID?.trim() || null
                      : existing.APPROVER_ORG_ID)
                : null;
        const approverPosNo =
            approverType === PurchaserApproverType.ORG_POS ||
            approverType === PurchaserApproverType.ORG_TREE_MGR
                ? (dto.APPROVER_POS_NO !== undefined
                      ? dto.APPROVER_POS_NO?.trim() || null
                      : existing.APPROVER_POS_NO)
                : null;
        const stepOrder = dto.STEP_ORDER ?? existing.STEP_ORDER;
        const minAmt =
            dto.MIN_AMOUNT_THB !== undefined
                ? dto.MIN_AMOUNT_THB
                : existing.MIN_AMOUNT_THB;
        const maxAmt =
            dto.MAX_AMOUNT_THB !== undefined
                ? dto.MAX_AMOUNT_THB
                : existing.MAX_AMOUNT_THB;

        this.validateFields({
            APPROVER_TYPE: approverType,
            PURCHASER_EMPNO: purchaserEmpno,
            APPROVER_ORG_ID: approverOrgId,
            APPROVER_POS_NO: approverPosNo,
            MIN_AMOUNT_THB: minAmt,
            MAX_AMOUNT_THB: maxAmt,
        });

        if (
            approverType === PurchaserApproverType.EMPNO &&
            purchaserEmpno &&
            (costCenterId !== existing.COST_CENTER_ID ||
                purchaserEmpno !== existing.PURCHASER_EMPNO ||
                stepOrder !== existing.STEP_ORDER)
        ) {
            const duplicate = await this.repo.findByUniqueKey(
                costCenterId,
                purchaserEmpno,
                stepOrder,
            );
            if (duplicate && duplicate.ID !== id) {
                throw new ConflictException(
                    `Purchaser '${purchaserEmpno}' is already mapped to cost center '${costCenterId}' at step ${stepOrder}`,
                );
            }
        }

        return this.repo.saveMapping({
            ID: existing.ID,
            COST_CENTER_ID: costCenterId,
            APPROVER_TYPE: approverType,
            PURCHASER_EMPNO: purchaserEmpno,
            APPROVER_ORG_ID: approverOrgId,
            APPROVER_POS_NO: approverPosNo,
            STEP_ORDER: stepOrder,
            MIN_AMOUNT_THB: minAmt,
            MAX_AMOUNT_THB: maxAmt,
            ROLE_LABEL:
                dto.ROLE_LABEL !== undefined
                    ? dto.ROLE_LABEL?.trim() || null
                    : existing.ROLE_LABEL,
            APPROVAL_MODE: dto.APPROVAL_MODE ?? existing.APPROVAL_MODE,
            IS_PRIMARY:
                dto.IS_PRIMARY !== undefined
                    ? dto.IS_PRIMARY
                    : existing.IS_PRIMARY,
            IS_ACTIVE:
                dto.IS_ACTIVE !== undefined
                    ? dto.IS_ACTIVE
                    : existing.IS_ACTIVE,
            UPDATED_BY: dto.UPDATED_BY?.trim() || existing.UPDATED_BY,
        });
    }

    async remove(id: number): Promise<{ deleted: boolean; id: number }> {
        await this.findOne(id);
        await this.repo.deleteById(id);
        return { deleted: true, id };
    }

    /**
     * Resolves active purchaser mappings for a Cost Center (falling back to '*' default group),
     * optionally filtering by total PR amount in THB for amount-tiered manager steps.
     */
    async resolveForCostCenter(
        costCenterId: string,
        totalAmountThb?: number,
    ): Promise<PurchaserCostCenterMap[]> {
        const trimmed = costCenterId.trim();
        let list = await this.repo.findActiveByCostCenter(trimmed);
        if (list.length === 0 && trimmed !== DEFAULT_PURCHASER_COST_CENTER) {
            list = await this.repo.findActiveByCostCenter(
                DEFAULT_PURCHASER_COST_CENTER,
            );
        }
        if (totalAmountThb === undefined) {
            return list;
        }
        return list.filter((m) => {
            const min = Number(m.MIN_AMOUNT_THB ?? 0);
            const max =
                m.MAX_AMOUNT_THB === null || m.MAX_AMOUNT_THB === undefined
                    ? null
                    : Number(m.MAX_AMOUNT_THB);
            return totalAmountThb >= min && (max === null || totalAmountThb < max);
        });
    }
}
