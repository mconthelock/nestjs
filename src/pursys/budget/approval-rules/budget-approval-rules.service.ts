import {
    BadRequestException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import {
    BudgetApprovalRule,
    BudgetApproverType,
} from 'src/common/Entities/pursys/table/BUDGET_APPROVAL_RULES.entity';
import { BudgetActor } from '../common/budget-rbac';
import { BudgetApprovalRulesRepository } from './budget-approval-rules.repository';
import { CreateBudgetApprovalRuleDto } from './dto/create-budget-approval-rule.dto';
import { UpdateBudgetApprovalRuleDto } from './dto/update-budget-approval-rule.dto';
import { QueryBudgetApprovalRuleDto } from './dto/query-budget-approval-rule.dto';

@Injectable()
export class BudgetApprovalRulesService {
    constructor(private readonly repo: BudgetApprovalRulesRepository) {}

    private validateRuleFields(data: {
        BUDGET_CATEGORY_ID?: number | null;
        MAIN_TYPE_CODE?: string | null;
        MIN_AMOUNT_THB?: number;
        MAX_AMOUNT_THB?: number | null;
        APPROVER_TYPE: BudgetApproverType;
        APPROVER_ORG_ID?: string | null;
        APPROVER_POS_NO?: string | null;
        APPROVER_EMPNO?: string | null;
    }): void {
        const hasCat = data.BUDGET_CATEGORY_ID !== null && data.BUDGET_CATEGORY_ID !== undefined;
        const hasMainType = Boolean(data.MAIN_TYPE_CODE?.trim());
        if (!hasCat && !hasMainType) {
            throw new BadRequestException(
                'Either BUDGET_CATEGORY_ID or MAIN_TYPE_CODE must be provided',
            );
        }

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

        if (data.APPROVER_TYPE === BudgetApproverType.ORG_POS) {
            if (!data.APPROVER_ORG_ID?.trim() || !data.APPROVER_POS_NO?.trim()) {
                throw new BadRequestException(
                    'APPROVER_ORG_ID and APPROVER_POS_NO are required when APPROVER_TYPE is ORG_POS',
                );
            }
        } else if (data.APPROVER_TYPE === BudgetApproverType.EMPNO) {
            if (!data.APPROVER_EMPNO?.trim()) {
                throw new BadRequestException(
                    'APPROVER_EMPNO is required when APPROVER_TYPE is EMPNO',
                );
            }
        }
    }

    async findAll(
        query: QueryBudgetApprovalRuleDto = {},
    ): Promise<BudgetApprovalRule[]> {
        return this.repo.findAll(query);
    }

    async findOne(id: number): Promise<BudgetApprovalRule> {
        const rule = await this.repo.findById(id);
        if (!rule) {
            throw new NotFoundException(`Budget approval rule #${id} not found`);
        }
        return rule;
    }

    async create(
        dto: CreateBudgetApprovalRuleDto,
        actor?: BudgetActor,
    ): Promise<BudgetApprovalRule> {
        this.validateRuleFields({
            BUDGET_CATEGORY_ID: dto.BUDGET_CATEGORY_ID ?? null,
            MAIN_TYPE_CODE: dto.MAIN_TYPE_CODE ?? null,
            MIN_AMOUNT_THB: dto.MIN_AMOUNT_THB ?? 0,
            MAX_AMOUNT_THB: dto.MAX_AMOUNT_THB ?? null,
            APPROVER_TYPE: dto.APPROVER_TYPE,
            APPROVER_ORG_ID: dto.APPROVER_ORG_ID ?? null,
            APPROVER_POS_NO: dto.APPROVER_POS_NO ?? null,
            APPROVER_EMPNO: dto.APPROVER_EMPNO ?? null,
        });

        const saved = await this.repo.saveRule({
            BUDGET_CATEGORY_ID: dto.BUDGET_CATEGORY_ID ?? null,
            MAIN_TYPE_CODE: dto.MAIN_TYPE_CODE?.trim() || null,
            STEP_ORDER: dto.STEP_ORDER ?? 1,
            MIN_AMOUNT_THB: dto.MIN_AMOUNT_THB ?? 0,
            MAX_AMOUNT_THB: dto.MAX_AMOUNT_THB ?? null,
            APPROVER_TYPE: dto.APPROVER_TYPE,
            APPROVER_ORG_ID:
                dto.APPROVER_TYPE === BudgetApproverType.ORG_POS
                    ? dto.APPROVER_ORG_ID?.trim() || null
                    : null,
            APPROVER_POS_NO:
                dto.APPROVER_TYPE === BudgetApproverType.ORG_POS
                    ? dto.APPROVER_POS_NO?.trim() || null
                    : null,
            APPROVER_EMPNO:
                dto.APPROVER_TYPE === BudgetApproverType.EMPNO
                    ? dto.APPROVER_EMPNO?.trim() || null
                    : null,
            ROLE_LABEL: dto.ROLE_LABEL?.trim() || null,
            IS_ACTIVE: dto.IS_ACTIVE ?? true,
            CREATED_BY: dto.CREATED_BY?.trim() || actor?.userId || null,
            UPDATED_BY: dto.CREATED_BY?.trim() || actor?.userId || null,
        });

        return (await this.repo.findById(saved.ID)) ?? saved;
    }

    async update(
        id: number,
        dto: UpdateBudgetApprovalRuleDto,
        actor?: BudgetActor,
    ): Promise<BudgetApprovalRule> {
        const existing = await this.findOne(id);
        const merged = {
            BUDGET_CATEGORY_ID:
                dto.BUDGET_CATEGORY_ID !== undefined
                    ? dto.BUDGET_CATEGORY_ID
                    : existing.BUDGET_CATEGORY_ID,
            MAIN_TYPE_CODE:
                dto.MAIN_TYPE_CODE !== undefined
                    ? dto.MAIN_TYPE_CODE?.trim() || null
                    : existing.MAIN_TYPE_CODE,
            STEP_ORDER: dto.STEP_ORDER ?? existing.STEP_ORDER,
            MIN_AMOUNT_THB:
                dto.MIN_AMOUNT_THB !== undefined
                    ? dto.MIN_AMOUNT_THB
                    : existing.MIN_AMOUNT_THB,
            MAX_AMOUNT_THB:
                dto.MAX_AMOUNT_THB !== undefined
                    ? dto.MAX_AMOUNT_THB
                    : existing.MAX_AMOUNT_THB,
            APPROVER_TYPE: dto.APPROVER_TYPE ?? existing.APPROVER_TYPE,
            APPROVER_ORG_ID:
                dto.APPROVER_ORG_ID !== undefined
                    ? dto.APPROVER_ORG_ID?.trim() || null
                    : existing.APPROVER_ORG_ID,
            APPROVER_POS_NO:
                dto.APPROVER_POS_NO !== undefined
                    ? dto.APPROVER_POS_NO?.trim() || null
                    : existing.APPROVER_POS_NO,
            APPROVER_EMPNO:
                dto.APPROVER_EMPNO !== undefined
                    ? dto.APPROVER_EMPNO?.trim() || null
                    : existing.APPROVER_EMPNO,
            ROLE_LABEL:
                dto.ROLE_LABEL !== undefined
                    ? dto.ROLE_LABEL?.trim() || null
                    : existing.ROLE_LABEL,
            IS_ACTIVE:
                dto.IS_ACTIVE !== undefined ? dto.IS_ACTIVE : existing.IS_ACTIVE,
        };

        this.validateRuleFields(merged);

        await this.repo.saveRule({
            ID: existing.ID,
            ...merged,
            APPROVER_ORG_ID:
                merged.APPROVER_TYPE === BudgetApproverType.ORG_POS
                    ? merged.APPROVER_ORG_ID
                    : null,
            APPROVER_POS_NO:
                merged.APPROVER_TYPE === BudgetApproverType.ORG_POS
                    ? merged.APPROVER_POS_NO
                    : null,
            APPROVER_EMPNO:
                merged.APPROVER_TYPE === BudgetApproverType.EMPNO
                    ? merged.APPROVER_EMPNO
                    : null,
            UPDATED_BY: dto.UPDATED_BY?.trim() || actor?.userId || null,
        });

        return this.findOne(id);
    }

    async remove(id: number): Promise<{ deleted: boolean; id: number }> {
        await this.findOne(id);
        await this.repo.deleteById(id);
        return { deleted: true, id };
    }

    /**
     * Resolves active budget approval rules matching a budget category (or fallback main type)
     * and cumulative/range amount in THB. Returns empty array if category requires no budget approver.
     */
    async resolveRulesForCategoryAmount(
        categoryId: number,
        mainTypeCode: string | null | undefined,
        amountThb: number,
    ): Promise<BudgetApprovalRule[]> {
        const candidates = await this.repo.findActiveForCategoryOrMainType(
            categoryId,
            mainTypeCode,
        );
        return candidates.filter((rule) => {
            const min = Number(rule.MIN_AMOUNT_THB ?? 0);
            const max =
                rule.MAX_AMOUNT_THB === null || rule.MAX_AMOUNT_THB === undefined
                    ? null
                    : Number(rule.MAX_AMOUNT_THB);
            return amountThb >= min && (max === null || amountThb < max);
        });
    }
}
