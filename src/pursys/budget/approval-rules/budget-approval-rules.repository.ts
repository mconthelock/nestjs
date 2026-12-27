import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { BudgetApprovalRule } from 'src/common/Entities/pursys/table/BUDGET_APPROVAL_RULES.entity';
import { QueryBudgetApprovalRuleDto } from './dto/query-budget-approval-rule.dto';

@Injectable()
export class BudgetApprovalRulesRepository extends BaseRepository {
    constructor(@InjectDataSource('mitsuConnection') ds: DataSource) {
        super(ds);
    }

    async findAll(
        query: QueryBudgetApprovalRuleDto = {},
    ): Promise<BudgetApprovalRule[]> {
        const repo = this.getRepository(BudgetApprovalRule);
        const qb = repo
            .createQueryBuilder('r')
            .leftJoinAndSelect('r.budgetCategory', 'cat')
            .leftJoinAndSelect('r.budgetMainType', 'mt');

        const includeInactive =
            query.includeInactive === 'true' || query.includeInactive === '1';
        if (!includeInactive) {
            qb.andWhere('r.IS_ACTIVE = :active', { active: 1 });
        }

        if (query.categoryId !== undefined) {
            qb.andWhere('r.BUDGET_CATEGORY_ID = :categoryId', {
                categoryId: query.categoryId,
            });
        }

        if (query.mainTypeCode?.trim()) {
            qb.andWhere('r.MAIN_TYPE_CODE = :mainTypeCode', {
                mainTypeCode: query.mainTypeCode.trim(),
            });
        }

        return qb
            .orderBy('r.BUDGET_CATEGORY_ID', 'ASC')
            .addOrderBy('r.MAIN_TYPE_CODE', 'ASC')
            .addOrderBy('r.STEP_ORDER', 'ASC')
            .addOrderBy('r.MIN_AMOUNT_THB', 'ASC')
            .getMany();
    }

    async findById(id: number): Promise<BudgetApprovalRule | null> {
        return this.getRepository(BudgetApprovalRule).findOne({
            where: { ID: id },
            relations: ['budgetCategory', 'budgetMainType'],
        });
    }

    async findActiveForCategoryOrMainType(
        categoryId: number,
        mainTypeCode?: string | null,
    ): Promise<BudgetApprovalRule[]> {
        const repo = this.getRepository(BudgetApprovalRule);
        const byCategory = await repo.find({
            where: { BUDGET_CATEGORY_ID: categoryId, IS_ACTIVE: true },
            order: { STEP_ORDER: 'ASC', MIN_AMOUNT_THB: 'ASC', ID: 'ASC' },
        });
        if (byCategory.length > 0) {
            return byCategory;
        }
        if (!mainTypeCode?.trim()) {
            return [];
        }
        return repo.find({
            where: {
                BUDGET_CATEGORY_ID: null as any,
                MAIN_TYPE_CODE: mainTypeCode.trim(),
                IS_ACTIVE: true,
            },
            order: { STEP_ORDER: 'ASC', MIN_AMOUNT_THB: 'ASC', ID: 'ASC' },
        });
    }

    async saveRule(
        data: Partial<BudgetApprovalRule>,
    ): Promise<BudgetApprovalRule> {
        const repo = this.getRepository(BudgetApprovalRule);
        return repo.save(repo.create(data));
    }

    async deleteById(id: number): Promise<void> {
        await this.getRepository(BudgetApprovalRule).delete({ ID: id });
    }
}
