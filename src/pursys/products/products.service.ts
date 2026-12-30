import {
    BadRequestException,
    ConflictException,
    Injectable,
    NotFoundException,
    StreamableFile,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as crypto from 'crypto';
import * as path from 'path';
import { createReadStream, promises as fs } from 'fs';
import {
    Product,
    ProductImageItem,
    ProductStatus,
    ProductType,
} from 'src/common/Entities/pursys/table/PRODUCTS.entity';
import {
    buildContentDisposition,
    getMimeType,
    safeJoin,
} from 'src/common/utils/files.utils';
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

const ALLOWED_IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif']);
const SAFE_IMAGE_FILENAME_REGEX = /^[A-Za-z0-9._-]+$/;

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

        let accessibleCategoryIds: number[] | null = null;
        if (query.OWNER_CODES && query.OWNER_CODES.length > 0) {
            accessibleCategoryIds =
                await this.categoriesService.resolveAccessibleCategoryIds(
                    query.OWNER_CODES,
                );
            if (accessibleCategoryIds.length === 0) {
                return {
                    draw,
                    recordsTotal: 0,
                    recordsFiltered: 0,
                    data: [],
                };
            }
        }

        const recordsTotal = accessibleCategoryIds
            ? await this.productRepo
                  .createQueryBuilder('p')
                  .where('p.CATEGORY_ID IN (:...accessibleCatIds)', {
                      accessibleCatIds: accessibleCategoryIds,
                  })
                  .getCount()
            : await this.productRepo.count();

        const qb = this.productRepo.createQueryBuilder('p').leftJoinAndSelect('p.category', 'c');

        if (accessibleCategoryIds) {
            qb.andWhere('p.CATEGORY_ID IN (:...accessibleCatIds)', {
                accessibleCatIds: accessibleCategoryIds,
            });
        }

        const rawKeyword = (query.keyword ?? query.search ?? '').trim();
        if (rawKeyword) {
            qb.andWhere('(LOWER(p.SKU) LIKE :kw OR LOWER(p.NAME) LIKE :kw)', {
                kw: `%${rawKeyword.toLowerCase()}%`,
            });
        }

        if (query.CATEGORY_ID) {
            const descendantIds = await this.categoriesService.getDescendantIds(query.CATEGORY_ID);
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

        const sortCol = ALLOWED_SORT_COLUMNS[(query.sortBy ?? 'ID').toUpperCase()] ?? 'p.ID';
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

    async getSummary(ownerCodes?: string[] | null): Promise<ProductSummaryResponse> {
        const emptySummary: ProductSummaryResponse = {
            total: 0,
            byStatus: {
                [ProductStatus.ACTIVE]: 0,
                [ProductStatus.INACTIVE]: 0,
                [ProductStatus.DISCONTINUED]: 0,
            },
            byType: {
                [ProductType.GOODS]: 0,
                [ProductType.SERVICE]: 0,
                [ProductType.RENTAL]: 0,
            },
        };

        let accessibleCategoryIds: number[] | null = null;
        if (ownerCodes && ownerCodes.length > 0) {
            accessibleCategoryIds =
                await this.categoriesService.resolveAccessibleCategoryIds(ownerCodes);
            if (accessibleCategoryIds.length === 0) {
                return emptySummary;
            }
        }

        const statusQb = this.productRepo
            .createQueryBuilder('p')
            .select('p.STATUS', 'status')
            .addSelect('COUNT(*)', 'cnt');
        if (accessibleCategoryIds) {
            statusQb.where('p.CATEGORY_ID IN (:...accessibleCatIds)', {
                accessibleCatIds: accessibleCategoryIds,
            });
        }
        const statusRows: Array<{ status: ProductStatus; cnt: string | number }> =
            await statusQb.groupBy('p.STATUS').getRawMany();

        const typeQb = this.productRepo
            .createQueryBuilder('p')
            .select('p.PRODUCT_TYPE', 'productType')
            .addSelect('COUNT(*)', 'cnt');
        if (accessibleCategoryIds) {
            typeQb.where('p.CATEGORY_ID IN (:...accessibleCatIds)', {
                accessibleCatIds: accessibleCategoryIds,
            });
        }
        const typeRows: Array<{ productType: ProductType; cnt: string | number }> =
            await typeQb.groupBy('p.PRODUCT_TYPE').getRawMany();

        const byStatus = { ...emptySummary.byStatus };
        let total = 0;
        for (const row of statusRows) {
            const count = Number(row.cnt ?? 0);
            if (row.status in byStatus) {
                byStatus[row.status] = count;
            }
            total += count;
        }

        const byType = { ...emptySummary.byType };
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

    getImagesDir(): string {
        const base = process.env.AMEC_FILE_PATH
            ? path.join(process.env.AMEC_FILE_PATH, process.env.STATE || 'dev')
            : path.join(process.cwd(), 'public');
        return path.resolve(base, 'pursys', 'products');
    }

    private decodeFilename(name: string): string {
        try {
            return Buffer.from(name, 'latin1').toString('utf8');
        } catch {
            return name;
        }
    }

    async saveImages(
        files: Express.Multer.File[],
        publicBaseUrl: string,
    ): Promise<ProductImageItem[]> {
        if (!Array.isArray(files) || files.length === 0) {
            throw new BadRequestException('Please attach at least one product image file');
        }

        const dir = this.getImagesDir();
        await fs.mkdir(dir, { recursive: true });
        const cleanBase = publicBaseUrl.replace(/\/+$/, '');
        const results: ProductImageItem[] = [];

        for (const file of files) {
            if (!file || !file.buffer?.length) {
                throw new BadRequestException('Uploaded image file is empty');
            }

            const originalName = this.decodeFilename(file.originalname || 'product.jpg');
            const ext = path.extname(originalName).toLowerCase();
            if (!ALLOWED_IMAGE_EXTENSIONS.has(ext)) {
                throw new BadRequestException(
                    'Only JPG, PNG, WEBP, and GIF image files are supported',
                );
            }

            const stamp = new Date()
                .toISOString()
                .replace(/[-:T.Z]/g, '')
                .slice(0, 14);
            const rand = crypto.randomBytes(4).toString('hex');
            const storedName = `PROD_${stamp}_${rand}${ext}`;
            const fullPath = safeJoin(dir, storedName);

            await fs.writeFile(fullPath, file.buffer);

            results.push({
                storedName,
                originalName,
                mimeType: file.mimetype || getMimeType(storedName),
                size: file.size || file.buffer.length,
                url: `${cleanBase}/pursys/products/images/${encodeURIComponent(storedName)}`,
            });
        }

        return results;
    }

    async getImageStream(filename: string): Promise<StreamableFile> {
        const trimmed = (filename || '').trim();
        if (!trimmed || !SAFE_IMAGE_FILENAME_REGEX.test(trimmed)) {
            throw new BadRequestException('Invalid image filename');
        }

        const dir = this.getImagesDir();
        const fullPath = safeJoin(dir, trimmed);

        try {
            await fs.access(fullPath);
        } catch {
            throw new NotFoundException(`Product image '${trimmed}' not found`);
        }

        const stream = createReadStream(fullPath);
        return new StreamableFile(stream, {
            type: getMimeType(trimmed),
            disposition: buildContentDisposition(trimmed, 'open'),
        });
    }
}
