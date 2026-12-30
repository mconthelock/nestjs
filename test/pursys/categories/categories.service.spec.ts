import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { CategoriesService } from 'src/pursys/categories/categories.service';
import { Category } from 'src/common/Entities/pursys/table/CATEGORIES.entity';

describe('CategoriesService', () => {
    let service: CategoriesService;
    let mockRepo: any;
    let mockDataSource: any;

    const sampleCategories: Category[] = [
        { CATEGORY_ID: 1, CATEGORY_NAME: 'Fasteners & Hardware', PARENT_ID: null, OWNERS: ['050101'] },
        { CATEGORY_ID: 2, CATEGORY_NAME: 'Hex Bolts', PARENT_ID: 1, OWNERS: null },
        { CATEGORY_ID: 3, CATEGORY_NAME: 'Metric Hex Bolts', PARENT_ID: 2, OWNERS: null },
        { CATEGORY_ID: 4, CATEGORY_NAME: 'Nuts & Washers', PARENT_ID: 1, OWNERS: ['050601'] },
        { CATEGORY_ID: 5, CATEGORY_NAME: 'Safety & PPE', PARENT_ID: null, OWNERS: ['ALL'] },
    ];

    beforeEach(() => {
        mockRepo = {
            find: jest.fn(),
            findOne: jest.fn(),
            create: jest.fn((data) => ({ ...data })),
            save: jest.fn(async (entity) => entity),
            count: jest.fn(),
            remove: jest.fn(async (entity) => entity),
        };
        mockDataSource = {
            isInitialized: true,
            options: { type: 'mysql' },
            query: jest.fn(async () => [{ cnt: 0 }]),
        };
        service = new CategoriesService(mockRepo, mockDataSource);
    });

    describe('getTree', () => {
        it('builds nested adjacency-list tree with paths and depths', async () => {
            mockRepo.find.mockResolvedValue(sampleCategories);

            const tree = await service.getTree();

            expect(tree).toHaveLength(2);
            expect(tree[0].CATEGORY_NAME).toBe('Fasteners & Hardware');
            expect(tree[0].DEPTH).toBe(0);
            expect(tree[0].PATH).toBe('Fasteners & Hardware');
            expect(tree[0].CHILDREN).toHaveLength(2);
            expect(tree[0].CHILDREN[0].CATEGORY_NAME).toBe('Hex Bolts');
            expect(tree[0].CHILDREN[0].DEPTH).toBe(1);
            expect(tree[0].CHILDREN[0].PATH).toBe('Fasteners & Hardware > Hex Bolts');
            expect(tree[0].CHILDREN[0].CHILDREN[0].CATEGORY_NAME).toBe('Metric Hex Bolts');
            expect(tree[0].CHILDREN[0].CHILDREN[0].DEPTH).toBe(2);
            expect(tree[0].CHILDREN[0].CHILDREN[0].PATH).toBe(
                'Fasteners & Hardware > Hex Bolts > Metric Hex Bolts',
            );
            expect(tree[1].CATEGORY_NAME).toBe('Safety & PPE');
            expect(tree[1].CHILDREN).toEqual([]);
        });
    });

    describe('getDescendantIds', () => {
        it('returns category id plus all descendant ids', async () => {
            mockRepo.find.mockResolvedValue(sampleCategories);

            const ids = await service.getDescendantIds(1);
            expect(ids).toEqual([1, 2, 4, 3]);
        });

        it('throws NotFoundException for unknown category', async () => {
            mockRepo.find.mockResolvedValue(sampleCategories);

            await expect(service.getDescendantIds(999)).rejects.toThrow(NotFoundException);
        });
    });

    describe('update (circular-reference guard)', () => {
        it('rejects setting PARENT_ID to self', async () => {
            mockRepo.findOne.mockResolvedValue({ ...sampleCategories[0] });

            await expect(service.update(1, { PARENT_ID: 1 })).rejects.toThrow(BadRequestException);
        });

        it('rejects setting PARENT_ID to a descendant (cycle prevention)', async () => {
            mockRepo.findOne
                .mockResolvedValueOnce({ ...sampleCategories[0] }) // existing id=1
                .mockResolvedValueOnce({ ...sampleCategories[2] }); // parent id=3
            mockRepo.find.mockResolvedValue(sampleCategories);

            await expect(service.update(1, { PARENT_ID: 3 })).rejects.toThrow(BadRequestException);
        });

        it('allows reparenting to a non-descendant category', async () => {
            mockRepo.findOne
                .mockResolvedValueOnce({ ...sampleCategories[1] }) // existing id=2
                .mockResolvedValueOnce({ ...sampleCategories[4] }); // parent id=5
            mockRepo.find.mockResolvedValue(sampleCategories);

            const updated = await service.update(2, { PARENT_ID: 5 });
            expect(updated.PARENT_ID).toBe(5);
            expect(mockRepo.save).toHaveBeenCalled();
        });
    });

    describe('remove (delete protection)', () => {
        it('throws ConflictException when child categories or products exist and force is false', async () => {
            mockRepo.findOne.mockResolvedValue({ ...sampleCategories[0] });
            mockRepo.count.mockResolvedValue(2);
            mockDataSource.query.mockResolvedValue([{ cnt: 5 }]);

            await expect(service.remove(1, false)).rejects.toThrow(ConflictException);
            expect(mockRepo.remove).not.toHaveBeenCalled();
        });

        it('deletes when force is true even if references exist', async () => {
            mockRepo.findOne.mockResolvedValue({ ...sampleCategories[0] });
            mockRepo.count.mockResolvedValue(2);
            mockDataSource.query.mockResolvedValue([{ cnt: 5 }]);

            const result = await service.remove(1, true);
            expect(result).toEqual({ deleted: true, id: 1, childCount: 2, productCount: 5 });
            expect(mockRepo.remove).toHaveBeenCalled();
        });
    });

    describe('OWNERS multi-level scoping & inheritance', () => {
        it('inherits root OWNERS down to children and matches Division / Department / ALL', async () => {
            mockRepo.find.mockResolvedValue(sampleCategories);

            // User in Division 050101, Dept 050601 sees everything (root 050101 + inherited children + child 050601 + ALL)
            const divAndDeptIds = await service.resolveAccessibleCategoryIds(['050101', '050601']);
            expect(divAndDeptIds).toEqual([1, 2, 3, 4, 5]);

            // User in Division 050101, Dept 050701 sees root 1 + inherited 2,3 + ALL 5, but NOT dept-restricted 4
            const otherDeptSameDivIds = await service.resolveAccessibleCategoryIds(['050101', '050701']);
            expect(otherDeptSameDivIds).toEqual([1, 2, 3, 5]);

            // User in unrelated Division 030101 sees ONLY ALL category (5)
            const unrelatedTree = await service.getTree(['030101', '030201']);
            expect(unrelatedTree).toHaveLength(1);
            expect(unrelatedTree[0].CATEGORY_ID).toBe(5);
            expect(unrelatedTree[0].EFFECTIVE_OWNERS).toEqual(['ALL']);
        });
    });
});
