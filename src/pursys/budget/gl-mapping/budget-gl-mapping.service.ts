import {
    BadRequestException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import { BudgetCategory } from 'src/common/Entities/pursys/table/BUDGET_CATEGORIES.entity';
import { BudgetCategoryRepository } from '../categories/budget-category.repository';
import { GlMappingQueryDto } from './dto/gl-mapping-query.dto';
import { UpdateGlMappingDto } from './dto/update-gl-mapping.dto';
import { BulkGlMappingDto } from './dto/bulk-gl-mapping.dto';

@Injectable()
export class BudgetGlMappingService {
    constructor(
        private readonly categoryRepo: BudgetCategoryRepository,
    ) {}

    async listMappings(query?: GlMappingQueryDto): Promise<BudgetCategory[]> {
        return this.categoryRepo.findLeafCategories({
            mainTypeCode: query?.mainTypeCode,
            scope: query?.scope,
            glAccountCode: query?.glAccountCode,
            unmappedOnly: query?.unmappedOnly,
        });
    }

    async updateMapping(
        categoryId: number,
        dto: UpdateGlMappingDto,
    ): Promise<BudgetCategory> {
        const category = await this.categoryRepo.findCategoryById(categoryId);
        if (!category) {
            throw new NotFoundException(
                `Budget category #${categoryId} not found`,
            );
        }
        if (!category.IS_LEAF) {
            throw new BadRequestException(
                `Category #${categoryId} is not a leaf node; GL account mapping is allowed on leaf categories only`,
            );
        }

        const glCode = dto.GL_ACCOUNT_CODE?.trim() || null;
        return this.categoryRepo.updateGlAccountCode(categoryId, glCode);
    }

    async bulkUpdateMappings(dto: BulkGlMappingDto): Promise<BudgetCategory[]> {
        if (!dto.items?.length) {
            throw new BadRequestException('items must not be empty');
        }

        // Deduplicate by CATEGORY_ID (last write wins if duplicate id appears)
        const dedupMap = new Map<number, string | null>();
        for (const item of dto.items) {
            dedupMap.set(item.CATEGORY_ID, item.GL_ACCOUNT_CODE?.trim() || null);
        }

        const ids = Array.from(dedupMap.keys());
        const existing = await this.categoryRepo.findCategoriesByIds(ids);
        const existingMap = new Map(existing.map((c) => [c.ID, c]));

        const missingIds: number[] = [];
        const nonLeafIds: number[] = [];

        for (const id of ids) {
            const cat = existingMap.get(id);
            if (!cat) {
                missingIds.push(id);
            } else if (!cat.IS_LEAF) {
                nonLeafIds.push(id);
            }
        }

        if (missingIds.length > 0) {
            throw new NotFoundException(
                `Budget category ID(s) not found: ${missingIds.join(', ')}`,
            );
        }
        if (nonLeafIds.length > 0) {
            throw new BadRequestException(
                `GL account mapping is allowed on leaf categories only; non-leaf ID(s): ${nonLeafIds.join(', ')}`,
            );
        }

        const payload = ids.map((categoryId) => ({
            categoryId,
            glAccountCode: dedupMap.get(categoryId) ?? null,
        }));

        return this.categoryRepo.bulkUpdateGlAccountCodes(payload);
    }
}
