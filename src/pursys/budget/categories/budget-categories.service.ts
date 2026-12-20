import {
    BadRequestException,
    ConflictException,
    ForbiddenException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import {
    BudgetCategory,
    BudgetCategoryScope,
} from 'src/common/Entities/pursys/table/BUDGET_CATEGORIES.entity';
import { BudgetMainType } from 'src/common/Entities/pursys/table/BUDGET_MAIN_TYPES.entity';
import { BudgetActor } from '../common/budget-rbac';
import { BudgetCategoryRepository } from './budget-category.repository';
import { CreateBudgetMainTypeDto } from './dto/create-main-type.dto';
import { UpdateBudgetMainTypeDto } from './dto/update-main-type.dto';
import { CreateBudgetCategoryDto } from './dto/create-category.dto';
import { UpdateBudgetCategoryDto } from './dto/update-category.dto';
import { UpdateBudgetCategoryStatusDto } from './dto/update-category-status.dto';
import { CategoryTreeQueryDto } from './dto/category-tree-query.dto';

export interface BudgetCategoryTreeNode extends BudgetCategory {
    children: BudgetCategoryTreeNode[];
}

@Injectable()
export class BudgetCategoriesService {
    constructor(
        private readonly categoryRepo: BudgetCategoryRepository,
    ) {}

    // ─── Main Types (Accounting only for writes) ───────────────────────────────

    async listMainTypes(includeInactive = false): Promise<BudgetMainType[]> {
        return this.categoryRepo.findAllMainTypes(includeInactive);
    }

    async createMainType(
        dto: CreateBudgetMainTypeDto,
        actor: BudgetActor,
    ): Promise<BudgetMainType> {
        if (!actor.isAccounting) {
            throw new ForbiddenException(
                'Only Accounting can manage 2-digit budget main types',
            );
        }

        const code = dto.CODE.trim();
        if (!/^[A-Za-z0-9]{2}$/.test(code)) {
            throw new BadRequestException(
                'Main type CODE must be exactly 2 alphanumeric characters',
            );
        }

        const existing = await this.categoryRepo.findMainTypeByCode(code);
        if (existing) {
            throw new ConflictException(
                `Budget main type '${code}' already exists`,
            );
        }

        return this.categoryRepo.saveMainType({
            CODE: code,
            NAME_TH: dto.NAME_TH.trim(),
            NAME_EN: dto.NAME_EN?.trim() ?? null,
            IS_ACTIVE: dto.IS_ACTIVE ?? true,
            CREATED_BY: dto.CREATED_BY ?? actor.userId,
        });
    }

    async updateMainType(
        code: string,
        dto: UpdateBudgetMainTypeDto,
        actor: BudgetActor,
    ): Promise<BudgetMainType> {
        if (!actor.isAccounting) {
            throw new ForbiddenException(
                'Only Accounting can manage 2-digit budget main types',
            );
        }

        const trimmedCode = code.trim();
        const existing = await this.categoryRepo.findMainTypeByCode(trimmedCode);
        if (!existing) {
            throw new NotFoundException(
                `Budget main type '${trimmedCode}' not found`,
            );
        }

        if (dto.NAME_TH !== undefined) {
            existing.NAME_TH = dto.NAME_TH.trim();
        }
        if (dto.NAME_EN !== undefined) {
            existing.NAME_EN = dto.NAME_EN ? dto.NAME_EN.trim() : null;
        }
        if (dto.IS_ACTIVE !== undefined) {
            existing.IS_ACTIVE = dto.IS_ACTIVE;
        }

        return this.categoryRepo.saveMainType(existing);
    }

    // ─── Unlimited-Depth Category Tree ─────────────────────────────────────────

    async getCategoryTree(
        query?: CategoryTreeQueryDto,
    ): Promise<BudgetCategoryTreeNode[]> {
        const flat = await this.categoryRepo.findAllCategories(query);
        return this.buildTree(flat);
    }

    buildTree(categories: BudgetCategory[]): BudgetCategoryTreeNode[] {
        const nodeMap = new Map<number, BudgetCategoryTreeNode>();
        const roots: BudgetCategoryTreeNode[] = [];

        for (const cat of categories) {
            nodeMap.set(cat.ID, {
                ...cat,
                children: [],
            });
        }

        for (const cat of categories) {
            const node = nodeMap.get(cat.ID)!;
            if (cat.PARENT_ID !== null && nodeMap.has(cat.PARENT_ID)) {
                nodeMap.get(cat.PARENT_ID)!.children.push(node);
            } else {
                roots.push(node);
            }
        }

        return roots;
    }

    async createCategory(
        dto: CreateBudgetCategoryDto,
        actor: BudgetActor,
    ): Promise<BudgetCategory> {
        const scope = dto.SCOPE ?? BudgetCategoryScope.DEPT;
        const ownerDeptId = this.resolveAndAuthorizeScope(
            scope,
            dto.OWNER_DEPT_ID ?? null,
            actor,
        );

        const mainTypeCode = dto.MAIN_TYPE_CODE.trim();
        const mainType =
            await this.categoryRepo.findMainTypeByCode(mainTypeCode);
        if (!mainType) {
            throw new NotFoundException(
                `Budget main type '${mainTypeCode}' not found`,
            );
        }
        if (!mainType.IS_ACTIVE) {
            throw new BadRequestException(
                `Budget main type '${mainTypeCode}' is inactive`,
            );
        }

        const parentId = dto.PARENT_ID ?? null;
        if (parentId !== null) {
            const parent = await this.categoryRepo.findCategoryById(parentId);
            if (!parent) {
                throw new NotFoundException(
                    `Parent category #${parentId} not found`,
                );
            }
            if (parent.MAIN_TYPE_CODE !== mainTypeCode) {
                throw new BadRequestException(
                    `Parent category #${parentId} belongs to main type '${parent.MAIN_TYPE_CODE}', not '${mainTypeCode}'`,
                );
            }
            if (
                !actor.isAccounting &&
                parent.SCOPE === BudgetCategoryScope.DEPT &&
                parent.OWNER_DEPT_ID !== actor.deptId
            ) {
                throw new ForbiddenException(
                    'Departments can only attach sub-categories under their own department categories or shared definitions',
                );
            }

            // Atomic IS_LEAF flip (1 -> 0) inside @UseTransaction('mitsuConnection')
            if (parent.IS_LEAF) {
                await this.categoryRepo.updateCategoryLeafFlag(parent.ID, false);
            }
        }

        if (dto.GL_ACCOUNT_CODE && !actor.isAccounting) {
            throw new ForbiddenException(
                'Only Accounting can assign GL_ACCOUNT_CODE',
            );
        }

        return this.categoryRepo.saveCategory({
            MAIN_TYPE_CODE: mainTypeCode,
            PARENT_ID: parentId,
            CODE: dto.CODE.trim(),
            NAME_TH: dto.NAME_TH.trim(),
            NAME_EN: dto.NAME_EN?.trim() ?? null,
            SCOPE: scope,
            OWNER_DEPT_ID: ownerDeptId,
            IS_LEAF: true,
            GL_ACCOUNT_CODE: dto.GL_ACCOUNT_CODE?.trim() ?? null,
            IS_ACTIVE: true,
            CREATED_BY: dto.CREATED_BY ?? actor.userId,
        });
    }

    async updateCategory(
        id: number,
        dto: UpdateBudgetCategoryDto,
        actor: BudgetActor,
    ): Promise<BudgetCategory> {
        const existing = await this.categoryRepo.findCategoryById(id);
        if (!existing) {
            throw new NotFoundException(`Budget category #${id} not found`);
        }

        this.assertCanManageCategory(existing, actor);

        const targetScope = dto.SCOPE ?? existing.SCOPE;
        const targetOwnerDept =
            dto.OWNER_DEPT_ID !== undefined
                ? dto.OWNER_DEPT_ID
                : existing.OWNER_DEPT_ID;
        const resolvedOwnerDept = this.resolveAndAuthorizeScope(
            targetScope,
            targetOwnerDept,
            actor,
        );

        const oldParentId = existing.PARENT_ID;
        const isReparenting =
            dto.PARENT_ID !== undefined && dto.PARENT_ID !== oldParentId;

        if (isReparenting) {
            const newParentId = dto.PARENT_ID ?? null;
            if (newParentId === id) {
                throw new BadRequestException(
                    'A category cannot be its own parent',
                );
            }

            if (newParentId !== null) {
                const newParent =
                    await this.categoryRepo.findCategoryById(newParentId);
                if (!newParent) {
                    throw new NotFoundException(
                        `Parent category #${newParentId} not found`,
                    );
                }
                if (newParent.MAIN_TYPE_CODE !== existing.MAIN_TYPE_CODE) {
                    throw new BadRequestException(
                        `New parent category #${newParentId} must belong to main type '${existing.MAIN_TYPE_CODE}'`,
                    );
                }

                await this.assertNoCycle(id, newParentId);

                if (newParent.IS_LEAF) {
                    await this.categoryRepo.updateCategoryLeafFlag(
                        newParent.ID,
                        false,
                    );
                }
            }

            existing.PARENT_ID = newParentId;
        }

        if (dto.CODE !== undefined) {
            existing.CODE = dto.CODE.trim();
        }
        if (dto.NAME_TH !== undefined) {
            existing.NAME_TH = dto.NAME_TH.trim();
        }
        if (dto.NAME_EN !== undefined) {
            existing.NAME_EN = dto.NAME_EN ? dto.NAME_EN.trim() : null;
        }
        existing.SCOPE = targetScope;
        existing.OWNER_DEPT_ID = resolvedOwnerDept;

        const saved = await this.categoryRepo.saveCategory(existing);

        if (isReparenting && oldParentId !== null) {
            const remainingChildren =
                await this.categoryRepo.countChildren(oldParentId);
            if (remainingChildren === 0) {
                await this.categoryRepo.updateCategoryLeafFlag(
                    oldParentId,
                    true,
                );
            }
        }

        return saved;
    }

    async updateCategoryStatus(
        id: number,
        dto: UpdateBudgetCategoryStatusDto,
        actor: BudgetActor,
    ): Promise<BudgetCategory> {
        const existing = await this.categoryRepo.findCategoryById(id);
        if (!existing) {
            throw new NotFoundException(`Budget category #${id} not found`);
        }

        this.assertCanManageCategory(existing, actor);

        if (!dto.IS_ACTIVE) {
            const lineCount =
                await this.categoryRepo.countBudgetLinesByCategoryId(id);
            if (lineCount > 0) {
                throw new ConflictException(
                    `Cannot deactivate category #${id}: referenced by ${lineCount} budget line(s)`,
                );
            }
        }

        existing.IS_ACTIVE = dto.IS_ACTIVE;
        return this.categoryRepo.saveCategory(existing);
    }

    // ─── Helpers ───────────────────────────────────────────────────────────────

    private resolveAndAuthorizeScope(
        scope: BudgetCategoryScope,
        requestedOwnerDeptId: string | null,
        actor: BudgetActor,
    ): string | null {
        if (
            scope === BudgetCategoryScope.SHARED_DEF ||
            scope === BudgetCategoryScope.SHARED_POOL
        ) {
            if (!actor.isAccounting) {
                throw new ForbiddenException(
                    `Only Accounting can manage ${scope} categories`,
                );
            }
            return requestedOwnerDeptId?.trim() || null;
        }

        // DEPT scope
        const normalizedDept =
            requestedOwnerDeptId?.trim() || actor.deptId || null;
        if (!normalizedDept) {
            throw new BadRequestException(
                'OWNER_DEPT_ID is required for DEPT scope categories',
            );
        }

        if (!actor.isAccounting && actor.deptId !== normalizedDept) {
            throw new ForbiddenException(
                `Department users can only manage categories for their own department (${actor.deptId ?? 'unknown'})`,
            );
        }

        return normalizedDept;
    }

    private assertCanManageCategory(
        category: BudgetCategory,
        actor: BudgetActor,
    ): void {
        if (actor.isAccounting) {
            return;
        }
        if (category.SCOPE !== BudgetCategoryScope.DEPT) {
            throw new ForbiddenException(
                `Only Accounting can manage ${category.SCOPE} categories`,
            );
        }
        if (!actor.deptId || category.OWNER_DEPT_ID !== actor.deptId) {
            throw new ForbiddenException(
                'Department users can only modify their own department categories',
            );
        }
    }

    private async assertNoCycle(
        categoryId: number,
        proposedParentId: number,
    ): Promise<void> {
        let cursorId: number | null = proposedParentId;
        const visited = new Set<number>([categoryId]);

        while (cursorId !== null) {
            if (visited.has(cursorId)) {
                throw new BadRequestException(
                    'Invalid reparenting: circular category hierarchy detected',
                );
            }
            visited.add(cursorId);
            const node = await this.categoryRepo.findCategoryById(cursorId);
            cursorId = node?.PARENT_ID ?? null;
        }
    }
}
