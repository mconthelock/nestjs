import {
    BadRequestException,
    ConflictException,
    Injectable,
    NotFoundException,
    Optional,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { Category } from 'src/common/Entities/pursys/table/CATEGORIES.entity';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';

export interface CategoryTreeNode {
    CATEGORY_ID: number;
    CATEGORY_NAME: string;
    PARENT_ID: number | null;
    PATH: string;
    DEPTH: number;
    CHILDREN: CategoryTreeNode[];
}

@Injectable()
export class CategoriesService {
    constructor(
        @InjectRepository(Category, 'mitsuConnection')
        private readonly categoryRepo: Repository<Category>,
        @Optional()
        @InjectDataSource('mitsuConnection')
        private readonly dataSource?: DataSource,
    ) {}

    async findAll(): Promise<Category[]> {
        return this.categoryRepo.find({ order: { CATEGORY_ID: 'ASC' } });
    }

    async findOne(id: number): Promise<Category> {
        const category = await this.categoryRepo.findOne({ where: { CATEGORY_ID: id } });
        if (!category) {
            throw new NotFoundException(`Category #${id} not found`);
        }
        return category;
    }

    async getTree(): Promise<CategoryTreeNode[]> {
        const all = await this.categoryRepo.find({ order: { CATEGORY_ID: 'ASC' } });
        const nodeMap = new Map<number, CategoryTreeNode>();

        for (const cat of all) {
            nodeMap.set(cat.CATEGORY_ID, {
                CATEGORY_ID: cat.CATEGORY_ID,
                CATEGORY_NAME: cat.CATEGORY_NAME,
                PARENT_ID: cat.PARENT_ID ?? null,
                PATH: cat.CATEGORY_NAME,
                DEPTH: 0,
                CHILDREN: [],
            });
        }

        const roots: CategoryTreeNode[] = [];
        for (const cat of all) {
            const node = nodeMap.get(cat.CATEGORY_ID)!;
            if (cat.PARENT_ID != null && nodeMap.has(cat.PARENT_ID)) {
                nodeMap.get(cat.PARENT_ID)!.CHILDREN.push(node);
            } else {
                roots.push(node);
            }
        }

        const populatePaths = (nodes: CategoryTreeNode[], prefix: string, depth: number) => {
            for (const node of nodes) {
                node.PATH = prefix ? `${prefix} > ${node.CATEGORY_NAME}` : node.CATEGORY_NAME;
                node.DEPTH = depth;
                populatePaths(node.CHILDREN, node.PATH, depth + 1);
            }
        };
        populatePaths(roots, '', 0);

        return roots;
    }

    async findTree(): Promise<CategoryTreeNode[]> {
        return this.getTree();
    }

    async getDescendantIds(categoryId: number): Promise<number[]> {
        const all = await this.categoryRepo.find({
            select: ['CATEGORY_ID', 'PARENT_ID'],
            order: { CATEGORY_ID: 'ASC' },
        });
        const exists = all.some((c) => c.CATEGORY_ID === categoryId);
        if (!exists) {
            throw new NotFoundException(`Category #${categoryId} not found`);
        }

        const childrenByParent = new Map<number, number[]>();
        for (const cat of all) {
            if (cat.PARENT_ID != null) {
                const list = childrenByParent.get(cat.PARENT_ID) ?? [];
                list.push(cat.CATEGORY_ID);
                childrenByParent.set(cat.PARENT_ID, list);
            }
        }

        const result: number[] = [];
        const visited = new Set<number>();
        const queue: number[] = [categoryId];

        while (queue.length > 0) {
            const current = queue.shift()!;
            if (visited.has(current)) continue;
            visited.add(current);
            result.push(current);

            const children = childrenByParent.get(current) ?? [];
            for (const childId of children) {
                if (!visited.has(childId)) {
                    queue.push(childId);
                }
            }
        }

        return result;
    }

    async getAncestorChain(categoryId: number): Promise<Category[]> {
        const all = await this.categoryRepo.find({ order: { CATEGORY_ID: 'ASC' } });
        const byId = new Map<number, Category>(all.map((c) => [c.CATEGORY_ID, c]));

        const target = byId.get(categoryId);
        if (!target) {
            throw new NotFoundException(`Category #${categoryId} not found`);
        }

        const chain: Category[] = [];
        const visited = new Set<number>();
        let cursor: Category | undefined = target;

        while (cursor && !visited.has(cursor.CATEGORY_ID)) {
            visited.add(cursor.CATEGORY_ID);
            chain.unshift(cursor);
            cursor = cursor.PARENT_ID != null ? byId.get(cursor.PARENT_ID) : undefined;
        }

        return chain;
    }

    async create(dto: CreateCategoryDto): Promise<Category> {
        const name = dto.CATEGORY_NAME.trim();
        if (!name) {
            throw new BadRequestException('Category CATEGORY_NAME cannot be blank');
        }

        const parentId: number | null = dto.PARENT_ID ?? null;
        if (parentId !== null) {
            await this.findOne(parentId);
        }

        const entity = this.categoryRepo.create({
            CATEGORY_NAME: name,
            PARENT_ID: parentId,
        });
        return this.categoryRepo.save(entity);
    }

    async update(id: number, dto: UpdateCategoryDto): Promise<Category> {
        const existing = await this.findOne(id);

        if (dto.CATEGORY_NAME !== undefined) {
            const name = dto.CATEGORY_NAME.trim();
            if (!name) {
                throw new BadRequestException('Category CATEGORY_NAME cannot be blank');
            }
            existing.CATEGORY_NAME = name;
        }

        if (dto.PARENT_ID !== undefined) {
            const nextParentId = dto.PARENT_ID ?? null;
            if (nextParentId !== null) {
                if (nextParentId === id) {
                    throw new BadRequestException('Category cannot be its own parent');
                }
                await this.findOne(nextParentId);

                const descendantIds = await this.getDescendantIds(id);
                if (descendantIds.includes(nextParentId)) {
                    throw new BadRequestException(
                        `Circular reference detected: Category #${nextParentId} is a descendant of Category #${id}`,
                    );
                }
            }
            existing.PARENT_ID = nextParentId;
        }

        return this.categoryRepo.save(existing);
    }

    async remove(
        id: number,
        force = false,
    ): Promise<{ deleted: true; id: number; childCount: number; productCount: number }> {
        const existing = await this.findOne(id);

        const childCount = await this.categoryRepo.count({ where: { PARENT_ID: id } });
        let productCount = 0;

        if (this.dataSource?.isInitialized) {
            const isOracle = this.dataSource.options.type === 'oracle';
            const sql = isOracle
                ? `SELECT COUNT(*) AS cnt FROM PURSYS.PRODUCTS WHERE CATEGORY_ID = :1 AND DELETED_AT IS NULL`
                : `SELECT COUNT(*) AS cnt FROM \`pursys\`.\`PRODUCTS\` WHERE CATEGORY_ID = ? AND DELETED_AT IS NULL`;
            const rows = await this.dataSource.query(sql, [id]);
            productCount = Number(rows?.[0]?.cnt ?? rows?.[0]?.CNT ?? 0);
        }

        if ((childCount > 0 || productCount > 0) && !force) {
            throw new ConflictException({
                message: `Cannot delete Category #${id} ('${existing.CATEGORY_NAME}') while referenced by ${childCount} child categor(ies) and ${productCount} active product(s). Pass force=true to proceed.`,
                childCount,
                productCount,
            });
        }

        await this.categoryRepo.remove(existing);
        return { deleted: true, id, childCount, productCount };
    }
}
