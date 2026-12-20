import {
    BadRequestException,
    ConflictException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import {
    AttributeDataType,
    CategoryAttribute,
    OptionSource,
} from 'src/common/Entities/pursys/table/CATEGORY_ATTRIBUTES.entity';
import { CreateCategoryAttributeDto } from './dto/create-category-attribute.dto';
import { UpdateCategoryAttributeDto } from './dto/update-category-attribute.dto';
import { CategoriesService } from './categories.service';
import { OptionFunctionRegistryService, OptionItem } from './option-function-registry.service';

export interface ResolvedCategoryAttribute {
    ID: number;
    CATEGORY_ID: number;
    NAME: string;
    DATA_TYPE: AttributeDataType;
    IS_REQUIRED: boolean;
    OPTION_SOURCE: OptionSource;
    FIXED_OPTIONS: string[] | null;
    FUNCTION_NAME: string | null;
    IS_INHERITED: boolean;
    SOURCE_CATEGORY_ID: number;
    SOURCE_CATEGORY_NAME: string;
    RESOLVED_OPTIONS: OptionItem[];
}

@Injectable()
export class CategoryAttributesService {
    constructor(
        @InjectRepository(CategoryAttribute, 'mitsuConnection')
        private readonly attrRepo: Repository<CategoryAttribute>,
        private readonly categoriesService: CategoriesService,
        private readonly optionRegistry: OptionFunctionRegistryService,
    ) {}

    private normalizeFixedOptions(raw: unknown): string[] | null {
        if (raw === null || raw === undefined) return null;
        if (Array.isArray(raw)) {
            return raw.map((item) => String(item));
        }
        if (typeof raw === 'string') {
            try {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed)) {
                    return parsed.map((item) => String(item));
                }
            } catch {
                throw new BadRequestException('FIXED_OPTIONS must be a valid JSON array');
            }
        }
        throw new BadRequestException('FIXED_OPTIONS must be a JSON array of strings');
    }

    private validateOptionConfig(
        optionSource: OptionSource,
        fixedOptions: string[] | null,
        functionName: string | null,
    ): { fixedOptions: string[] | null; functionName: string | null } {
        if (optionSource === OptionSource.NONE) {
            return { fixedOptions: null, functionName: null };
        }
        if (optionSource === OptionSource.FIXED) {
            if (!fixedOptions || fixedOptions.length === 0) {
                throw new BadRequestException(
                    'FIXED_OPTIONS must be a non-empty array when OPTION_SOURCE is fixed',
                );
            }
            return { fixedOptions, functionName: null };
        }
        if (optionSource === OptionSource.FUNCTION) {
            const fnName = functionName?.trim() || '';
            if (!fnName) {
                throw new BadRequestException(
                    'FUNCTION_NAME is required when OPTION_SOURCE is function',
                );
            }
            if (!this.optionRegistry.has(fnName)) {
                throw new BadRequestException(
                    `Unregistered FUNCTION_NAME '${fnName}'. Allowed: ${this.optionRegistry.listNames().join(', ')}`,
                );
            }
            return { fixedOptions: null, functionName: fnName };
        }
        throw new BadRequestException(`Unsupported OPTION_SOURCE '${optionSource}'`);
    }

    async findByCategory(categoryId: number): Promise<CategoryAttribute[]> {
        await this.categoriesService.findOne(categoryId);
        return this.attrRepo.find({
            where: { CATEGORY_ID: categoryId },
            order: { ID: 'ASC' },
        });
    }

    async findOne(attributeId: number): Promise<CategoryAttribute> {
        const attr = await this.attrRepo.findOne({ where: { ID: attributeId } });
        if (!attr) {
            throw new NotFoundException(`CategoryAttribute #${attributeId} not found`);
        }
        return attr;
    }

    async create(categoryId: number, dto: CreateCategoryAttributeDto): Promise<CategoryAttribute> {
        await this.categoriesService.findOne(categoryId);

        const name = dto.NAME.trim();
        if (!name) {
            throw new BadRequestException('Attribute NAME cannot be blank');
        }

        const duplicate = await this.attrRepo.findOne({
            where: { CATEGORY_ID: categoryId, NAME: name },
        });
        if (duplicate) {
            throw new ConflictException(
                `Category #${categoryId} already has an attribute named '${name}'`,
            );
        }

        const dataType = dto.DATA_TYPE ?? AttributeDataType.TEXT;
        const optionSource = dto.OPTION_SOURCE ?? OptionSource.NONE;
        const normalizedFixed = this.normalizeFixedOptions(dto.FIXED_OPTIONS ?? null);
        const validated = this.validateOptionConfig(
            optionSource,
            normalizedFixed,
            dto.FUNCTION_NAME ?? null,
        );

        const entity = this.attrRepo.create({
            CATEGORY_ID: categoryId,
            NAME: name,
            DATA_TYPE: dataType,
            IS_REQUIRED: Boolean(dto.IS_REQUIRED),
            OPTION_SOURCE: optionSource,
            FIXED_OPTIONS: validated.fixedOptions,
            FUNCTION_NAME: validated.functionName,
        });

        return this.attrRepo.save(entity);
    }

    async update(
        attributeId: number,
        dto: UpdateCategoryAttributeDto,
    ): Promise<CategoryAttribute> {
        const existing = await this.findOne(attributeId);

        if (dto.NAME !== undefined) {
            const name = dto.NAME.trim();
            if (!name) {
                throw new BadRequestException('Attribute NAME cannot be blank');
            }
            if (name !== existing.NAME) {
                const duplicate = await this.attrRepo.findOne({
                    where: { CATEGORY_ID: existing.CATEGORY_ID, NAME: name },
                });
                if (duplicate) {
                    throw new ConflictException(
                        `Category #${existing.CATEGORY_ID} already has an attribute named '${name}'`,
                    );
                }
                existing.NAME = name;
            }
        }

        if (dto.DATA_TYPE !== undefined) {
            existing.DATA_TYPE = dto.DATA_TYPE;
        }
        if (dto.IS_REQUIRED !== undefined) {
            existing.IS_REQUIRED = Boolean(dto.IS_REQUIRED);
        }

        const nextOptionSource = dto.OPTION_SOURCE ?? existing.OPTION_SOURCE;
        const nextFixed =
            dto.FIXED_OPTIONS !== undefined
                ? this.normalizeFixedOptions(dto.FIXED_OPTIONS)
                : this.normalizeFixedOptions(existing.FIXED_OPTIONS);
        const nextFn =
            dto.FUNCTION_NAME !== undefined ? dto.FUNCTION_NAME : existing.FUNCTION_NAME;

        const validated = this.validateOptionConfig(nextOptionSource, nextFixed, nextFn);
        existing.OPTION_SOURCE = nextOptionSource;
        existing.FIXED_OPTIONS = validated.fixedOptions;
        existing.FUNCTION_NAME = validated.functionName;

        return this.attrRepo.save(existing);
    }

    async remove(attributeId: number): Promise<{ deleted: true; id: number }> {
        const existing = await this.findOne(attributeId);
        await this.attrRepo.remove(existing);
        return { deleted: true, id: attributeId };
    }

    async resolveOptions(attr: Pick<CategoryAttribute, 'OPTION_SOURCE' | 'FIXED_OPTIONS' | 'FUNCTION_NAME'>): Promise<OptionItem[]> {
        if (attr.OPTION_SOURCE === OptionSource.NONE) {
            return [];
        }
        if (attr.OPTION_SOURCE === OptionSource.FIXED) {
            const list = this.normalizeFixedOptions(attr.FIXED_OPTIONS) ?? [];
            return list.map((v) => ({ value: v, label: v }));
        }
        if (attr.OPTION_SOURCE === OptionSource.FUNCTION) {
            if (!attr.FUNCTION_NAME) {
                return [];
            }
            return this.optionRegistry.resolve(attr.FUNCTION_NAME);
        }
        return [];
    }

    async getResolvedAttributes(categoryId: number): Promise<ResolvedCategoryAttribute[]> {
        const chain = await this.categoriesService.getAncestorChain(categoryId);
        const categoryIds = chain.map((c) => c.CATEGORY_ID);

        const allAttrs = await this.attrRepo.find({
            where: { CATEGORY_ID: In(categoryIds) },
            order: { ID: 'ASC' },
        });

        const attrsByCategory = new Map<number, CategoryAttribute[]>();
        for (const attr of allAttrs) {
            const list = attrsByCategory.get(attr.CATEGORY_ID) ?? [];
            list.push(attr);
            attrsByCategory.set(attr.CATEGORY_ID, list);
        }

        // Merge from root down to target category so child overrides parent by NAME
        const mergedByName = new Map<
            string,
            { attr: CategoryAttribute; sourceName: string }
        >();
        for (const cat of chain) {
            const attrs = attrsByCategory.get(cat.CATEGORY_ID) ?? [];
            for (const attr of attrs) {
                mergedByName.set(attr.NAME, { attr, sourceName: cat.CATEGORY_NAME });
            }
        }

        const resolved: ResolvedCategoryAttribute[] = [];
        for (const { attr, sourceName } of mergedByName.values()) {
            const normalizedFixed = this.normalizeFixedOptions(attr.FIXED_OPTIONS);
            const options = await this.resolveOptions({
                OPTION_SOURCE: attr.OPTION_SOURCE,
                FIXED_OPTIONS: normalizedFixed,
                FUNCTION_NAME: attr.FUNCTION_NAME,
            });
            resolved.push({
                ID: attr.ID,
                CATEGORY_ID: attr.CATEGORY_ID,
                NAME: attr.NAME,
                DATA_TYPE: attr.DATA_TYPE,
                IS_REQUIRED: Boolean(attr.IS_REQUIRED),
                OPTION_SOURCE: attr.OPTION_SOURCE,
                FIXED_OPTIONS: normalizedFixed,
                FUNCTION_NAME: attr.FUNCTION_NAME ?? null,
                IS_INHERITED: attr.CATEGORY_ID !== categoryId,
                SOURCE_CATEGORY_ID: attr.CATEGORY_ID,
                SOURCE_CATEGORY_NAME: sourceName,
                RESOLVED_OPTIONS: options,
            });
        }

        return resolved;
    }

    listRegisteredFunctions(): string[] {
        return this.optionRegistry.listNames();
    }
}
