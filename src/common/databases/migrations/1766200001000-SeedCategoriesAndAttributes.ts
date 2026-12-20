import { MigrationInterface, QueryRunner } from 'typeorm';

interface SeedAttribute {
    category: string;
    name: string;
    dataType: 'text' | 'number' | 'option';
    isRequired: 0 | 1;
    optionSource: 'none' | 'fixed' | 'function';
    fixedOptions: string[] | null;
    functionName?: string | null;
}

const ROOT_CATEGORIES: string[] = [
    'Cutting Tools & Tooling',
    'Fasteners & Hardware',
    'Bearings & Transmission',
    'Pneumatics & Hydraulics',
    'Electrical & Automation',
    'Chemicals & Lubricants',
    'IT, Office & Furniture',
    'Safety & PPE',
    'Packaging Materials',
    'Molds, Dies, Jigs & Parts',
    'Services, Rentals & Fees',
];

const SUB_CATEGORIES: Array<{ parent: string; name: string }> = [
    // 1. Cutting Tools & Tooling
    { parent: 'Cutting Tools & Tooling', name: 'Drills' },
    { parent: 'Cutting Tools & Tooling', name: 'Endmills' },
    { parent: 'Cutting Tools & Tooling', name: 'Taps & Dies' },
    { parent: 'Cutting Tools & Tooling', name: 'Inserts & Holders' },
    // 2. Fasteners & Hardware
    { parent: 'Fasteners & Hardware', name: 'Hex Bolts' },
    { parent: 'Fasteners & Hardware', name: 'Socket Cap Screws' },
    { parent: 'Fasteners & Hardware', name: 'Nuts & Washers' },
    // 11. Services, Rentals & Fees
    { parent: 'Services, Rentals & Fees', name: 'Equipment Rental' },
    { parent: 'Services, Rentals & Fees', name: 'Calibration & Testing' },
    { parent: 'Services, Rentals & Fees', name: 'Waste Management & Disposal' },
];

const DEFAULT_ATTRIBUTES: SeedAttribute[] = [
    // Fasteners & Hardware
    { category: 'Fasteners & Hardware', name: 'thread_size', dataType: 'text', isRequired: 0, optionSource: 'none', fixedOptions: null },
    { category: 'Fasteners & Hardware', name: 'pitch', dataType: 'number', isRequired: 0, optionSource: 'none', fixedOptions: null },
    { category: 'Fasteners & Hardware', name: 'length', dataType: 'number', isRequired: 0, optionSource: 'none', fixedOptions: null },
    { category: 'Fasteners & Hardware', name: 'material_grade', dataType: 'option', isRequired: 0, optionSource: 'fixed', fixedOptions: ['SUS304', 'SUS316', 'Steel 8.8', 'Steel 10.9', 'Brass'] },

    // Bearings & Transmission
    { category: 'Bearings & Transmission', name: 'bearing_number', dataType: 'text', isRequired: 0, optionSource: 'none', fixedOptions: null },
    { category: 'Bearings & Transmission', name: 'inner_diameter', dataType: 'number', isRequired: 0, optionSource: 'none', fixedOptions: null },
    { category: 'Bearings & Transmission', name: 'outer_diameter', dataType: 'number', isRequired: 0, optionSource: 'none', fixedOptions: null },

    // Cutting Tools & Tooling
    { category: 'Cutting Tools & Tooling', name: 'tool_type', dataType: 'option', isRequired: 0, optionSource: 'fixed', fixedOptions: ['Drill', 'Endmill', 'Tap', 'Insert', 'Reamer', 'Cutter'] },
    { category: 'Cutting Tools & Tooling', name: 'shank_dia', dataType: 'number', isRequired: 0, optionSource: 'none', fixedOptions: null },
    { category: 'Cutting Tools & Tooling', name: 'coating', dataType: 'text', isRequired: 0, optionSource: 'none', fixedOptions: null },

    // Molds, Dies, Jigs & Parts
    { category: 'Molds, Dies, Jigs & Parts', name: 'drawing_no', dataType: 'text', isRequired: 0, optionSource: 'none', fixedOptions: null },
    { category: 'Molds, Dies, Jigs & Parts', name: 'model', dataType: 'text', isRequired: 0, optionSource: 'none', fixedOptions: null },

    // Electrical & Automation
    { category: 'Electrical & Automation', name: 'voltage', dataType: 'text', isRequired: 0, optionSource: 'none', fixedOptions: null },
    { category: 'Electrical & Automation', name: 'current_rating', dataType: 'text', isRequired: 0, optionSource: 'none', fixedOptions: null },

    // IT, Office & Furniture
    { category: 'IT, Office & Furniture', name: 'device_type', dataType: 'option', isRequired: 0, optionSource: 'fixed', fixedOptions: ['Desktop PC', 'Laptop', 'Monitor', 'Printer', 'UPS', 'Server'] },
    { category: 'IT, Office & Furniture', name: 'specs_summary', dataType: 'text', isRequired: 0, optionSource: 'none', fixedOptions: null },

    // Chemicals & Lubricants
    { category: 'Chemicals & Lubricants', name: 'hazard_status', dataType: 'option', isRequired: 0, optionSource: 'fixed', fixedOptions: ['Non-Hazardous', 'Hazardous'] },
    { category: 'Chemicals & Lubricants', name: 'hazard_no', dataType: 'text', isRequired: 0, optionSource: 'none', fixedOptions: null },

    // Services, Rentals & Fees
    { category: 'Services, Rentals & Fees', name: 'service_period', dataType: 'text', isRequired: 0, optionSource: 'none', fixedOptions: null },
];

export class SeedCategoriesAndAttributes1766200001000 implements MigrationInterface {
    name = 'SeedCategoriesAndAttributes1766200001000';

    private async upsertCategory(
        queryRunner: QueryRunner,
        name: string,
        parentId: number | null,
    ): Promise<number> {
        const existing = parentId === null
            ? await queryRunner.query(
                  `SELECT \`ID\` FROM \`CATEGORIES\` WHERE \`NAME\` = ? AND \`PARENT_ID\` IS NULL LIMIT 1`,
                  [name],
              )
            : await queryRunner.query(
                  `SELECT \`ID\` FROM \`CATEGORIES\` WHERE \`NAME\` = ? AND \`PARENT_ID\` = ? LIMIT 1`,
                  [name, parentId],
              );

        if (existing.length > 0) {
            return existing[0].ID;
        }

        const result = await queryRunner.query(
            `INSERT INTO \`CATEGORIES\` (\`NAME\`, \`PARENT_ID\`) VALUES (?, ?)`,
            [name, parentId],
        );
        return result.insertId;
    }

    public async up(queryRunner: QueryRunner): Promise<void> {
        const rootIdMap = new Map<string, number>();

        // 1. Seed 11 Root Categories
        for (const rootName of ROOT_CATEGORIES) {
            const id = await this.upsertCategory(queryRunner, rootName, null);
            rootIdMap.set(rootName, id);
        }

        // 2. Seed Initial Sub-Categories
        for (const sub of SUB_CATEGORIES) {
            const parentId = rootIdMap.get(sub.parent);
            if (!parentId) {
                throw new Error(`Parent category not found: ${sub.parent}`);
            }
            await this.upsertCategory(queryRunner, sub.name, parentId);
        }

        // 3. Seed Default CATEGORY_ATTRIBUTES (idempotent upsert on UK_CAT_ATTR_NAME)
        for (const attr of DEFAULT_ATTRIBUTES) {
            const categoryId = rootIdMap.get(attr.category);
            if (!categoryId) {
                throw new Error(`Category not found for attribute ${attr.name}: ${attr.category}`);
            }
            const fixedOptionsJson = attr.fixedOptions ? JSON.stringify(attr.fixedOptions) : null;
            await queryRunner.query(
                `INSERT INTO \`CATEGORY_ATTRIBUTES\`
                    (\`CATEGORY_ID\`, \`NAME\`, \`DATA_TYPE\`, \`IS_REQUIRED\`, \`OPTION_SOURCE\`, \`FIXED_OPTIONS\`, \`FUNCTION_NAME\`)
                 VALUES (?, ?, ?, ?, ?, ?, ?)
                 ON DUPLICATE KEY UPDATE
                    \`DATA_TYPE\` = VALUES(\`DATA_TYPE\`),
                    \`IS_REQUIRED\` = VALUES(\`IS_REQUIRED\`),
                    \`OPTION_SOURCE\` = VALUES(\`OPTION_SOURCE\`),
                    \`FIXED_OPTIONS\` = VALUES(\`FIXED_OPTIONS\`),
                    \`FUNCTION_NAME\` = VALUES(\`FUNCTION_NAME\`)`,
                [
                    categoryId,
                    attr.name,
                    attr.dataType,
                    attr.isRequired,
                    attr.optionSource,
                    fixedOptionsJson,
                    attr.functionName ?? null,
                ],
            );
        }
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        for (const attr of DEFAULT_ATTRIBUTES) {
            await queryRunner.query(
                `DELETE ca FROM \`CATEGORY_ATTRIBUTES\` ca
                 INNER JOIN \`CATEGORIES\` c ON c.\`ID\` = ca.\`CATEGORY_ID\`
                 WHERE c.\`NAME\` = ? AND c.\`PARENT_ID\` IS NULL AND ca.\`NAME\` = ?`,
                [attr.category, attr.name],
            );
        }
        for (const sub of SUB_CATEGORIES) {
            await queryRunner.query(
                `DELETE child FROM \`CATEGORIES\` child
                 INNER JOIN \`CATEGORIES\` parent ON parent.\`ID\` = child.\`PARENT_ID\`
                 WHERE parent.\`NAME\` = ? AND parent.\`PARENT_ID\` IS NULL AND child.\`NAME\` = ?`,
                [sub.parent, sub.name],
            );
        }
        for (const rootName of ROOT_CATEGORIES) {
            await queryRunner.query(
                `DELETE FROM \`CATEGORIES\` WHERE \`NAME\` = ? AND \`PARENT_ID\` IS NULL`,
                [rootName],
            );
        }
    }
}
