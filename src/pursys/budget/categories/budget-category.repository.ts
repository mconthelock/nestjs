import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, In } from 'typeorm';
import { BaseRepository } from 'src/common/repositories/base-repository';
import { BudgetMainType } from 'src/common/Entities/pursys/table/BUDGET_MAIN_TYPES.entity';
import {
    BudgetCategory,
    BudgetCategoryScope,
} from 'src/common/Entities/pursys/table/BUDGET_CATEGORIES.entity';
import { BudgetLine } from 'src/common/Entities/pursys/table/BUDGET_LINES.entity';
import { CategoryTreeQueryDto } from './dto/category-tree-query.dto';

@Injectable()
export class BudgetCategoryRepository extends BaseRepository {
    constructor(@InjectDataSource('mitsuConnection') ds: DataSource) {
        super(ds);
    }

    // ─── Main Types ────────────────────────────────────────────────────────────

    async findAllMainTypes(includeInactive = false): Promise<BudgetMainType[]> {
        const repo = this.getRepository(BudgetMainType);
        if (includeInactive) {
            return repo.find({ order: { CODE: 'ASC' } });
        }
        return repo.find({
            where: { IS_ACTIVE: true },
            order: { CODE: 'ASC' },
        });
    }

    async findMainTypeByCode(code: string): Promise<BudgetMainType | null> {
        return this.getRepository(BudgetMainType).findOne({
            where: { CODE: code },
        });
    }

    async saveMainType(data: Partial<BudgetMainType>): Promise<BudgetMainType> {
        const repo = this.getRepository(BudgetMainType);
        return repo.save(repo.create(data));
    }

    // ─── Categories ────────────────────────────────────────────────────────────

    async findAllCategories(
        query?: CategoryTreeQueryDto,
    ): Promise<BudgetCategory[]> {
        const qb = this.getRepository(BudgetCategory)
            .createQueryBuilder('cat')
            .orderBy('cat.MAIN_TYPE_CODE', 'ASC')
            .addOrderBy('cat.CODE', 'ASC')
            .addOrderBy('cat.ID', 'ASC');

        if (!query?.includeInactive) {
            qb.andWhere('cat.IS_ACTIVE = :isActive', { isActive: 1 });
        }
        if (query?.mainTypeCode?.trim()) {
            qb.andWhere('cat.MAIN_TYPE_CODE = :mainTypeCode', {
                mainTypeCode: query.mainTypeCode.trim(),
            });
        }
        if (query?.scope) {
            qb.andWhere('cat.SCOPE = :scope', { scope: query.scope });
        }
        if (query?.ownerDeptId?.trim()) {
            qb.andWhere('cat.OWNER_DEPT_ID = :ownerDeptId', {
                ownerDeptId: query.ownerDeptId.trim(),
            });
        }

        return qb.getMany();
    }

    async findCategoryById(id: number): Promise<BudgetCategory | null> {
        return this.getRepository(BudgetCategory).findOne({
            where: { ID: id },
        });
    }

    async findCategoriesByIds(ids: number[]): Promise<BudgetCategory[]> {
        if (!ids.length) {
            return [];
        }
        return this.getRepository(BudgetCategory).find({
            where: { ID: In(ids) },
        });
    }

    async findLeafCategories(filters?: {
        mainTypeCode?: string;
        scope?: BudgetCategoryScope;
        glAccountCode?: string;
        unmappedOnly?: boolean;
    }): Promise<BudgetCategory[]> {
        const qb = this.getRepository(BudgetCategory)
            .createQueryBuilder('cat')
            .where('cat.IS_LEAF = :isLeaf', { isLeaf: 1 })
            .andWhere('cat.IS_ACTIVE = :isActive', { isActive: 1 })
            .orderBy('cat.MAIN_TYPE_CODE', 'ASC')
            .addOrderBy('cat.CODE', 'ASC');

        if (filters?.mainTypeCode?.trim()) {
            qb.andWhere('cat.MAIN_TYPE_CODE = :mainTypeCode', {
                mainTypeCode: filters.mainTypeCode.trim(),
            });
        }
        if (filters?.scope) {
            qb.andWhere('cat.SCOPE = :scope', { scope: filters.scope });
        }
        if (filters?.glAccountCode?.trim()) {
            qb.andWhere('cat.GL_ACCOUNT_CODE = :glAccountCode', {
                glAccountCode: filters.glAccountCode.trim(),
            });
        }
        if (filters?.unmappedOnly) {
            qb.andWhere(
                '(cat.GL_ACCOUNT_CODE IS NULL OR cat.GL_ACCOUNT_CODE = :empty)',
                { empty: '' },
            );
        }

        return qb.getMany();
    }

    async saveCategory(data: Partial<BudgetCategory>): Promise<BudgetCategory> {
        const repo = this.getRepository(BudgetCategory);
        return repo.save(repo.create(data));
    }

    async updateCategoryLeafFlag(id: number, isLeaf: boolean): Promise<void> {
        await this.getRepository(BudgetCategory).update(
            { ID: id },
            { IS_LEAF: isLeaf },
        );
    }

    async countChildren(parentId: number): Promise<number> {
        return this.getRepository(BudgetCategory).count({
            where: { PARENT_ID: parentId },
        });
    }

    async countBudgetLinesByCategoryId(categoryId: number): Promise<number> {
        return this.getRepository(BudgetLine).count({
            where: { CATEGORY_ID: categoryId },
        });
    }

    async updateGlAccountCode(
        categoryId: number,
        glAccountCode: string | null,
    ): Promise<BudgetCategory> {
        const repo = this.getRepository(BudgetCategory);
        await repo.update(
            { ID: categoryId },
            { GL_ACCOUNT_CODE: glAccountCode },
        );
        return repo.findOneOrFail({ where: { ID: categoryId } });
    }

    async bulkUpdateGlAccountCodes(
        items: Array<{ categoryId: number; glAccountCode: string | null }>,
    ): Promise<BudgetCategory[]> {
        const repo = this.getRepository(BudgetCategory);
        const updated: BudgetCategory[] = [];
        for (const item of items) {
            await repo.update(
                { ID: item.categoryId },
                { GL_ACCOUNT_CODE: item.glAccountCode },
            );
            const row = await repo.findOneOrFail({
                where: { ID: item.categoryId },
            });
            updated.push(row);
        }
        return updated;
    }
}
