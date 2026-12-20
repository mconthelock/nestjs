import {
    BadRequestException,
    ConflictException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Product, ProductStatus, ProductType } from 'src/common/Entities/pursys/table/PRODUCTS.entity';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { ProductQueryDto } from './dto/product-query.dto';
import { CategoriesService } from '../categories/categories.service';
import { ExtraAttributesValidatorService } from './extra-attributes-validator.service';

const SYSTEM_MANAGED_PRICE_FIELDS = [
    'LAST_PURCHASE_PRICE',
    'LAST_PURCHASE_CURRENCY',
    'LAST_PURCHASE_DATE',
] as const;

const ALLOWED_SORT_COLUMNS: Record<string, string> = {
    ID: 'p.ID',
    SKU: 'p.SKU',
    NAME: 'p.NAME',
    UNIT_CODE: 'p.UNIT_CODE',
    PRODUCT_TYPE: 'p.PRODUCT_TYPE',
    STATUS: 'p.STATUS',
    DEFAULT_VENDOR_CODE: 'p.DEFAULT_VENDOR_CODE',
    LAST_PURCHASE_PRICE: 'p.LAST_PURCHASE_PRICE',
    CREATED_AT: 'p.CREATED_AT',
    UPDATED_AT: 'p.UPDATED_AT',
};

export interface ProductServerSideResponse {
    draw: number;
    recordsTotal: number;
    recordsFiltered: number;
    data: Product[];
}

export interface ProductSummaryResponse {
    total: number;
    byStatus: Record<ProductStatus, number>;
    byType: Record<ProductType, number>;
}

@Injectable()
export class ProductsService {
    constructor(
        @InjectRepository(Product, 'mitsuConnection')
        private readonly productRepo: Repository<Product>,
        private readonly categoriesService: CategoriesService,
        private readonly extraAttributesValidator: ExtraAttributesValidatorService,
    ) {}

    private assertNoDirectPriceWrite(payload: Record<string, unknown>): void {
        const forbidden = SYSTEM_MANAGED_PRICE_FIELDS.filter(
            (field) => payload[field] !== undefined,
        );
        if (forbidden.length > 0) {
            throw new BadRequestException(
                `Direct writes to system-managed price cache fields (${forbidden.join(', ')}) are not allowed. Update prices via approved Quotations.`,
            );
        }
    }

    async findAll(): Promise<Product[]> {
        return this.productRepo.find({
            relations: ['category'],
            order: { ID: 'DESC' },
        });
    }

    async findOne(id: number): Promise<Product> {
        const product = await this.productRepo.findOne({
            where: { ID: id },
            relations: ['category'],
        });
        if (!product) {
            throw new NotFoundException(`Product #${id} not found`);
        }
        return product;
    }

    async create(dto: CreateProductDto): Promise<Product> {
        this.assertNoDirectPriceWrite(dto as unknown as Record<string, unknown>);

        const sku = dto.SKU.trim();
        const name = dto.NAME.trim();
        if (!sku || !name) {
            throw new BadRequestException('SKU and NAME cannot be blank');
        }

        const existingSku = await this.productRepo.findOne({
            where: { SKU: sku },
            withDeleted: true,
        });
        if (existingSku) {
            throw new ConflictException(`Product with SKU '${sku}' already exists`);
        }

        const categoryId = dto.CATEGORY_ID ?? null;
        if (categoryId !== null) {
            await this.categoriesService.findOne(categoryId);
        }

        const validatedExtra = await this.extraAttributesValidator.validateAndMerge(
            categoryId,
            dto.EXTRA_ATTRIBUTES ?? {},
        );

        const entity = this.productRepo.create({
            SKU: sku,
            NAME: name,
            DESCRIPTION: dto.DESCRIPTION ?? null,
            UNIT_CODE: dto.UNIT_CODE?.trim() || 'Pce',
            PRODUCT_TYPE: dto.PRODUCT_TYPE ?? ProductType.GOODS,
            STATUS: dto.STATUS ?? ProductStatus.ACTIVE,
            CATEGORY_ID: categoryId,
            DEFAULT_VENDOR_CODE: dto.DEFAULT_VENDOR_CODE?.trim() || null,
            EXTRA_ATTRIBUTES: validatedExtra,
        });

        return this.productRepo.save(entity);
    }

    async update(id: number, dto: UpdateProductDto): Promise<Product> {
        this.assertNoDirectPriceWrite(dto as unknown as Record<string, unknown>);

        const existing = await this.findOne(id);

        if (dto.SKU !== undefined) {
            const sku = dto.SKU.trim();
            if (!sku) {
                throw new BadRequestException('SKU cannot be blank');
            }
            if (sku !== existing.SKU) {
                const duplicate = await this.productRepo.findOne({
                    where: { SKU: sku },
                    withDeleted: true,
                });
                if (duplicate) {
                    throw new ConflictException(`Product with SKU '${sku}' already exists`);
                }
                existing.SKU = sku;
            }
        }

        if (dto.NAME !== undefined) {
            const name = dto.NAME.trim();
            if (!name) {
                throw new BadRequestException('Product NAME cannot be blank');
            }
            existing.NAME = name;
        }

        if (dto.DESCRIPTION !== undefined) {
            existing.DESCRIPTION = dto.DESCRIPTION ?? null;
        }
        if (dto.UNIT_CODE !== undefined) {
            existing.UNIT_CODE = dto.UNIT_CODE.trim() || existing.UNIT_CODE;
        }
        if (dto.PRODUCT_TYPE !== undefined) {
            existing.PRODUCT_TYPE = dto.PRODUCT_TYPE;
        }
        if (dto.STATUS !== undefined) {
            existing.STATUS = dto.STATUS;
        }
        if (dto.DEFAULT_VENDOR_CODE !== undefined) {
            existing.DEFAULT_VENDOR_CODE = dto.DEFAULT_VENDOR_CODE?.trim() || null;
        }

        const nextCategoryId =
            dto.CATEGORY_ID !== undefined ? (dto.CATEGORY_ID ?? null) : existing.CATEGORY_ID;
        if (dto.CATEGORY_ID !== undefined && nextCategoryId !== null) {
            await this.categoriesService.findOne(nextCategoryId);
        }
        existing.CATEGORY_ID = nextCategoryId;

        if (dto.EXTRA_ATTRIBUTES !== undefined || dto.CATEGORY_ID !== undefined) {
            const incomingExtra =
                dto.EXTRA_ATTRIBUTES !== undefined
                    ? dto.EXTRA_ATTRIBUTES
                    : (existing.EXTRA_ATTRIBUTES ?? {});
            existing.EXTRA_ATTRIBUTES = await this.extraAttributesValidator.validateAndMerge(
                nextCategoryId,
                incomingExtra,
                existing.EXTRA_ATTRIBUTES ?? undefined,
            );
        }

        return this.productRepo.save(existing);
    }

    async updateStatus(id: number, status: ProductStatus): Promise<Product> {
        const existing = await this.findOne(id);
        existing.STATUS = status;
        return this.productRepo.save(existing);
    }

    async remove(id: number): Promise<{ deleted: true; id: number }> {
        await this.findOne(id);
        await this.productRepo.softDelete(id);
        return { deleted: true, id };
    }

    async findServerSide(query: ProductQueryDto): Promise<ProductServerSideResponse> {
        const draw = Number(query.draw ?? 1);
        const limit = Number(query.length ?? query.limit ?? 25);
        const offset =
            query.start !== undefined
                ? Number(query.start)
                : Math.max(0, (Number(query.page ?? 1) - 1) * limit);

        const recordsTotal = await this.productRepo.count();

        const qb = this.productRepo
            .createQueryBuilder('p')
            .leftJoinAndSelect('p.category', 'c');

        const rawKeyword = (query.keyword ?? query.search ?? '').trim();
        if (rawKeyword) {
            qb.andWhere('(LOWER(p.SKU) LIKE :kw OR LOWER(p.NAME) LIKE :kw)', {
                kw: `%${rawKeyword.toLowerCase()}%`,
            });
        }

        if (query.CATEGORY_ID) {
            const descendantIds = await this.categoriesService.getDescendantIds(
                query.CATEGORY_ID,
            );
            qb.andWhere('p.CATEGORY_ID IN (:...catIds)', { catIds: descendantIds });
        }

        if (query.PRODUCT_TYPE) {
            qb.andWhere('p.PRODUCT_TYPE = :productType', {
                productType: query.PRODUCT_TYPE,
            });
        }

        if (query.STATUS) {
            qb.andWhere('p.STATUS = :status', { status: query.STATUS });
        }

        if (query.DEFAULT_VENDOR_CODE?.trim()) {
            qb.andWhere('p.DEFAULT_VENDOR_CODE = :vendorCode', {
                vendorCode: query.DEFAULT_VENDOR_CODE.trim(),
            });
        }

        const isOracle = this.productRepo.manager.connection.options.type === 'oracle';

        if (query.LEGACY_EXPENSE_TYPE?.trim()) {
            const expr = isOracle
                ? `JSON_VALUE(p.EXTRA_ATTRIBUTES, '$.legacy_tracking.expense_type') = :legacyExp`
                : `JSON_UNQUOTE(JSON_EXTRACT(p.EXTRA_ATTRIBUTES, '$.legacy_tracking.expense_type')) = :legacyExp`;
            qb.andWhere(expr, { legacyExp: query.LEGACY_EXPENSE_TYPE.trim() });
        }

        if (query.LEGACY_CATALOG_ID?.trim()) {
            const expr = isOracle
                ? `JSON_VALUE(p.EXTRA_ATTRIBUTES, '$.legacy_tracking.catalog_id') = :legacyCat`
                : `JSON_UNQUOTE(JSON_EXTRACT(p.EXTRA_ATTRIBUTES, '$.legacy_tracking.catalog_id')) = :legacyCat`;
            qb.andWhere(expr, { legacyCat: query.LEGACY_CATALOG_ID.trim() });
        }

        const sortCol =
            ALLOWED_SORT_COLUMNS[(query.sortBy ?? 'ID').toUpperCase()] ?? 'p.ID';
        const sortDir: 'ASC' | 'DESC' =
            (query.sortDir ?? 'DESC').toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

        qb.orderBy(sortCol, sortDir).skip(offset).take(limit);

        const [data, recordsFiltered] = await qb.getManyAndCount();

        return {
            draw,
            recordsTotal,
            recordsFiltered,
            data,
        };
    }

    async getSummary(): Promise<ProductSummaryResponse> {
        const statusRows: Array<{ status: ProductStatus; cnt: string | number }> =
            await this.productRepo
                .createQueryBuilder('p')
                .select('p.STATUS', 'status')
                .addSelect('COUNT(*)', 'cnt')
                .groupBy('p.STATUS')
                .getRawMany();

        const typeRows: Array<{ productType: ProductType; cnt: string | number }> =
            await this.productRepo
                .createQueryBuilder('p')
                .select('p.PRODUCT_TYPE', 'productType')
                .addSelect('COUNT(*)', 'cnt')
                .groupBy('p.PRODUCT_TYPE')
                .getRawMany();

        const byStatus: Record<ProductStatus, number> = {
            [ProductStatus.ACTIVE]: 0,
            [ProductStatus.INACTIVE]: 0,
            [ProductStatus.DISCONTINUED]: 0,
        };
        let total = 0;
        for (const row of statusRows) {
            const count = Number(row.cnt ?? 0);
            if (row.status in byStatus) {
                byStatus[row.status] = count;
            }
            total += count;
        }

        const byType: Record<ProductType, number> = {
            [ProductType.GOODS]: 0,
            [ProductType.SERVICE]: 0,
            [ProductType.RENTAL]: 0,
        };
        for (const row of typeRows) {
            const count = Number(row.cnt ?? 0);
            if (row.productType in byType) {
                byType[row.productType] = count;
            }
        }

        return {
            total,
            byStatus,
            byType,
        };
    }
}
