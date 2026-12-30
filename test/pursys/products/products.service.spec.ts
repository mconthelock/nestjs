import { BadRequestException, ConflictException, NotFoundException, StreamableFile } from '@nestjs/common';
import * as os from 'os';
import * as path from 'path';
import { promises as fs } from 'fs';
import { ProductsService } from 'src/pursys/products/products.service';
import { Product, ProductStatus, ProductType } from 'src/common/Entities/pursys/table/PRODUCTS.entity';

describe('ProductsService', () => {
    let service: ProductsService;
    let mockRepo: any;
    let mockCategoriesService: any;
    let mockValidator: any;

    const existingProduct: Partial<Product> = {
        ID: 101,
        SKU: 'BOLT-M10-120',
        NAME: 'Hex Bolt M10x120',
        UNIT_CODE: 'Pce',
        PRODUCT_TYPE: ProductType.GOODS,
        STATUS: ProductStatus.ACTIVE,
        CATEGORY_ID: 2,
        DEFAULT_VENDOR_CODE: 'V001',
        LAST_PURCHASE_PRICE: 12.5,
        LAST_PURCHASE_CURRENCY: 'Bt.',
        EXTRA_ATTRIBUTES: {
            thread_size: 'M10',
            legacy_tracking: { expense_type: '56', catalog_id: '56101' },
        },
    };

    beforeEach(() => {
        mockRepo = {
            find: jest.fn(),
            findOne: jest.fn(),
            create: jest.fn((data) => ({ ...data })),
            save: jest.fn(async (entity) => entity),
            softDelete: jest.fn(async () => ({ affected: 1 })),
            count: jest.fn(async () => 1),
            createQueryBuilder: jest.fn(),
            manager: { connection: { options: { type: 'mysql' } } },
        };
        mockCategoriesService = {
            findOne: jest.fn(async (id: number) => ({ CATEGORY_ID: id, CATEGORY_NAME: `Cat ${id}` })),
            getDescendantIds: jest.fn(async (id: number) => [id]),
        };
        mockValidator = {
            validateAndMerge: jest.fn(async (_catId, incoming, existing) => ({
                ...incoming,
                ...(existing?.legacy_tracking ? { legacy_tracking: existing.legacy_tracking } : {}),
            })),
        };
        service = new ProductsService(mockRepo, mockCategoriesService, mockValidator);
    });

    it('blocks direct writes to LAST_PURCHASE_PRICE / CURRENCY / DATE on update', async () => {
        await expect(
            service.update(101, {
                NAME: 'Updated Bolt',
                LAST_PURCHASE_PRICE: 999,
            } as any),
        ).rejects.toThrow(BadRequestException);

        await expect(
            service.create({
                SKU: 'NEW-001',
                NAME: 'New Item',
                LAST_PURCHASE_CURRENCY: 'USD',
            } as any),
        ).rejects.toThrow(BadRequestException);
    });

    it('rejects duplicate SKU on create', async () => {
        mockRepo.findOne.mockResolvedValue({ ...existingProduct });

        await expect(
            service.create({ SKU: 'BOLT-M10-120', NAME: 'Duplicate' }),
        ).rejects.toThrow(ConflictException);
    });

    it('preserves legacy_tracking when updating EXTRA_ATTRIBUTES', async () => {
        mockRepo.findOne.mockResolvedValue({ ...existingProduct });

        const updated = await service.update(101, {
            EXTRA_ATTRIBUTES: { thread_size: 'M12' },
        });

        expect(mockValidator.validateAndMerge).toHaveBeenCalledWith(
            2,
            { thread_size: 'M12' },
            existingProduct.EXTRA_ATTRIBUTES,
        );
        expect(updated.EXTRA_ATTRIBUTES?.legacy_tracking).toEqual({
            expense_type: '56',
            catalog_id: '56101',
        });
    });

    it('performs soft delete via softDelete (not hard remove)', async () => {
        mockRepo.findOne.mockResolvedValue({ ...existingProduct });

        const res = await service.remove(101);
        expect(res).toEqual({ deleted: true, id: 101 });
        expect(mockRepo.softDelete).toHaveBeenCalledWith(101);
    });

    it('throws NotFoundException when deleting unknown product', async () => {
        mockRepo.findOne.mockResolvedValue(null);

        await expect(service.remove(999)).rejects.toThrow(NotFoundException);
    });

    it('transitions product status cleanly', async () => {
        mockRepo.findOne.mockResolvedValue({ ...existingProduct });

        const updated = await service.updateStatus(101, ProductStatus.DISCONTINUED);
        expect(updated.STATUS).toBe(ProductStatus.DISCONTINUED);
        expect(mockRepo.save).toHaveBeenCalled();
    });

    it('aggregates KPI summary by status and product type', async () => {
        const statusQb = {
            select: jest.fn().mockReturnThis(),
            addSelect: jest.fn().mockReturnThis(),
            groupBy: jest.fn().mockReturnThis(),
            getRawMany: jest.fn(async () => [
                { status: ProductStatus.ACTIVE, cnt: '12' },
                { status: ProductStatus.DISCONTINUED, cnt: '3' },
            ]),
        };
        const typeQb = {
            select: jest.fn().mockReturnThis(),
            addSelect: jest.fn().mockReturnThis(),
            groupBy: jest.fn().mockReturnThis(),
            getRawMany: jest.fn(async () => [
                { productType: ProductType.GOODS, cnt: '10' },
                { productType: ProductType.SERVICE, cnt: '3' },
                { productType: ProductType.RENTAL, cnt: '2' },
            ]),
        };
        mockRepo.createQueryBuilder
            .mockReturnValueOnce(statusQb)
            .mockReturnValueOnce(typeQb);

        const summary = await service.getSummary();
        expect(summary).toEqual({
            total: 15,
            byStatus: { ACTIVE: 12, INACTIVE: 0, DISCONTINUED: 3 },
            byType: { GOODS: 10, SERVICE: 3, RENTAL: 2 },
        });
    });

    it('saves uploaded product images and streams them back', async () => {
        const tmpRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'pursys-prod-img-'));
        const prevPath = process.env.AMEC_FILE_PATH;
        const prevState = process.env.STATE;
        process.env.AMEC_FILE_PATH = tmpRoot;
        process.env.STATE = 'test';

        try {
            const fakeFile = {
                originalname: 'bolt-photo.png',
                mimetype: 'image/png',
                size: 8,
                buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
            } as Express.Multer.File;

            const saved = await service.saveImages([fakeFile], 'http://localhost:3000/api');
            expect(saved).toHaveLength(1);
            expect(saved[0].originalName).toBe('bolt-photo.png');
            expect(saved[0].storedName).toMatch(/^PROD_\d{14}_[a-f0-9]{8}\.png$/);
            expect(saved[0].url).toBe(
                `http://localhost:3000/api/pursys/products/images/${saved[0].storedName}`,
            );

            const streamable = await service.getImageStream(saved[0].storedName);
            expect(streamable).toBeInstanceOf(StreamableFile);
            streamable.getStream().destroy();
        } finally {
            process.env.AMEC_FILE_PATH = prevPath;
            process.env.STATE = prevState;
            await fs.rm(tmpRoot, { recursive: true, force: true });
        }
    });

    it('rejects invalid image extensions and unsafe filenames', async () => {
        await expect(service.saveImages([], 'http://localhost:3000')).rejects.toThrow(
            BadRequestException,
        );

        await expect(
            service.saveImages(
                [
                    {
                        originalname: 'doc.pdf',
                        mimetype: 'application/pdf',
                        size: 4,
                        buffer: Buffer.from('test'),
                    } as Express.Multer.File,
                ],
                'http://localhost:3000',
            ),
        ).rejects.toThrow(BadRequestException);

        await expect(service.getImageStream('../secret.png')).rejects.toThrow(
            BadRequestException,
        );
    });
});
