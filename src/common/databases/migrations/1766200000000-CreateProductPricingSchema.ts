import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateProductPricingSchema1766200000000 implements MigrationInterface {
    name = 'CreateProductPricingSchema1766200000000';

    private async hasConstraint(
        queryRunner: QueryRunner,
        tableName: string,
        constraintName: string,
    ): Promise<boolean> {
        const rows = await queryRunner.query(
            `SELECT 1 FROM information_schema.TABLE_CONSTRAINTS
             WHERE TABLE_SCHEMA = DATABASE()
               AND TABLE_NAME = ?
               AND CONSTRAINT_NAME = ?
             LIMIT 1`,
            [tableName, constraintName],
        );
        return rows.length > 0;
    }

    private async hasIndex(
        queryRunner: QueryRunner,
        tableName: string,
        indexName: string,
    ): Promise<boolean> {
        const rows = await queryRunner.query(
            `SELECT 1 FROM information_schema.STATISTICS
             WHERE TABLE_SCHEMA = DATABASE()
               AND TABLE_NAME = ?
               AND INDEX_NAME = ?
             LIMIT 1`,
            [tableName, indexName],
        );
        return rows.length > 0;
    }

    private async hasColumn(
        queryRunner: QueryRunner,
        tableName: string,
        columnName: string,
    ): Promise<boolean> {
        const rows = await queryRunner.query(
            `SELECT 1 FROM information_schema.COLUMNS
             WHERE TABLE_SCHEMA = DATABASE()
               AND TABLE_NAME = ?
               AND COLUMN_NAME = ?
             LIMIT 1`,
            [tableName, columnName],
        );
        return rows.length > 0;
    }

    private async hasTable(queryRunner: QueryRunner, tableName: string): Promise<boolean> {
        const rows = await queryRunner.query(
            `SELECT 1 FROM information_schema.TABLES
             WHERE TABLE_SCHEMA = DATABASE()
               AND TABLE_NAME = ?
             LIMIT 1`,
            [tableName],
        );
        return rows.length > 0;
    }

    public async up(queryRunner: QueryRunner): Promise<void> {
        // ====================================================================
        // 1. CATEGORIES (Adjacency List tree via PARENT_ID)
        // ====================================================================
        if (!(await this.hasTable(queryRunner, 'CATEGORIES'))) {
            await queryRunner.query(`
                CREATE TABLE \`CATEGORIES\` (
                    \`ID\` INT NOT NULL AUTO_INCREMENT,
                    \`NAME\` VARCHAR(255) NOT NULL,
                    \`PARENT_ID\` INT NULL,
                    PRIMARY KEY (\`ID\`),
                    INDEX \`IDX_CATEGORIES_PARENT\` (\`PARENT_ID\`),
                    CONSTRAINT \`FK_CATEGORIES_PARENT\`
                        FOREIGN KEY (\`PARENT_ID\`) REFERENCES \`CATEGORIES\`(\`ID\`)
                        ON DELETE CASCADE
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
            `);
        } else if (await this.hasColumn(queryRunner, 'CATEGORIES', 'CATEGORY_ID')) {
            // Upgrade legacy CATEGORIES columns (CATEGORY_ID/CATEGORY_NAME -> ID/NAME)
            if (await this.hasConstraint(queryRunner, 'CATEGORY_ATTRIBUTES', 'FK_CATEGORY_ATTR_CATEGORY')) {
                await queryRunner.query(
                    `ALTER TABLE \`CATEGORY_ATTRIBUTES\` DROP FOREIGN KEY \`FK_CATEGORY_ATTR_CATEGORY\``,
                );
            }
            if (await this.hasConstraint(queryRunner, 'PRODUCTS', 'FK_PRODUCTS_CATEGORY')) {
                await queryRunner.query(
                    `ALTER TABLE \`PRODUCTS\` DROP FOREIGN KEY \`FK_PRODUCTS_CATEGORY\``,
                );
            }
            if (await this.hasConstraint(queryRunner, 'CATEGORIES', 'FK_CATEGORIES_PARENT')) {
                await queryRunner.query(
                    `ALTER TABLE \`CATEGORIES\` DROP FOREIGN KEY \`FK_CATEGORIES_PARENT\``,
                );
            }

            await queryRunner.query(
                `ALTER TABLE \`CATEGORIES\` CHANGE COLUMN \`CATEGORY_ID\` \`ID\` INT NOT NULL AUTO_INCREMENT`,
            );
            if (await this.hasColumn(queryRunner, 'CATEGORIES', 'CATEGORY_NAME')) {
                await queryRunner.query(
                    `ALTER TABLE \`CATEGORIES\` CHANGE COLUMN \`CATEGORY_NAME\` \`NAME\` VARCHAR(255) NOT NULL`,
                );
            }
            if (!(await this.hasIndex(queryRunner, 'CATEGORIES', 'IDX_CATEGORIES_PARENT'))) {
                await queryRunner.query(
                    `CREATE INDEX \`IDX_CATEGORIES_PARENT\` ON \`CATEGORIES\` (\`PARENT_ID\`)`,
                );
            }
            await queryRunner.query(`
                ALTER TABLE \`CATEGORIES\`
                ADD CONSTRAINT \`FK_CATEGORIES_PARENT\`
                    FOREIGN KEY (\`PARENT_ID\`) REFERENCES \`CATEGORIES\`(\`ID\`)
                    ON DELETE CASCADE
            `);
        }

        // ====================================================================
        // 2. CATEGORY_ATTRIBUTES (Dynamic Attributes Registry)
        // ====================================================================
        if (!(await this.hasTable(queryRunner, 'CATEGORY_ATTRIBUTES'))) {
            await queryRunner.query(`
                CREATE TABLE \`CATEGORY_ATTRIBUTES\` (
                    \`ID\` INT NOT NULL AUTO_INCREMENT,
                    \`CATEGORY_ID\` INT NOT NULL,
                    \`NAME\` VARCHAR(100) NOT NULL,
                    \`DATA_TYPE\` VARCHAR(20) NOT NULL DEFAULT 'text',
                    \`IS_REQUIRED\` TINYINT(1) NOT NULL DEFAULT 0,
                    \`OPTION_SOURCE\` VARCHAR(20) NOT NULL DEFAULT 'none',
                    \`FIXED_OPTIONS\` JSON NULL,
                    \`FUNCTION_NAME\` VARCHAR(100) NULL,
                    PRIMARY KEY (\`ID\`),
                    UNIQUE KEY \`UK_CAT_ATTR_NAME\` (\`CATEGORY_ID\`, \`NAME\`),
                    INDEX \`IDX_CAT_ATTR_CATEGORY\` (\`CATEGORY_ID\`),
                    CONSTRAINT \`FK_CAT_ATTR_CATEGORY\`
                        FOREIGN KEY (\`CATEGORY_ID\`) REFERENCES \`CATEGORIES\`(\`ID\`)
                        ON DELETE CASCADE,
                    CONSTRAINT \`CHK_CAT_ATTR_DATA_TYPE\` CHECK (\`DATA_TYPE\` IN ('text', 'number', 'option')),
                    CONSTRAINT \`CHK_CAT_ATTR_IS_REQ\` CHECK (\`IS_REQUIRED\` IN (0, 1)),
                    CONSTRAINT \`CHK_CAT_ATTR_OPT_SRC\` CHECK (\`OPTION_SOURCE\` IN ('none', 'fixed', 'function'))
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
            `);
        } else {
            if (await this.hasColumn(queryRunner, 'CATEGORY_ATTRIBUTES', 'ATTNAME')) {
                await queryRunner.query(
                    `ALTER TABLE \`CATEGORY_ATTRIBUTES\` CHANGE COLUMN \`ATTNAME\` \`NAME\` VARCHAR(100) NOT NULL`,
                );
            }
            await queryRunner.query(
                `ALTER TABLE \`CATEGORY_ATTRIBUTES\` MODIFY COLUMN \`FUNCTION_NAME\` VARCHAR(100) NULL`,
            );
            if (!(await this.hasConstraint(queryRunner, 'CATEGORY_ATTRIBUTES', 'UK_CAT_ATTR_NAME'))) {
                await queryRunner.query(
                    `ALTER TABLE \`CATEGORY_ATTRIBUTES\` ADD CONSTRAINT \`UK_CAT_ATTR_NAME\` UNIQUE (\`CATEGORY_ID\`, \`NAME\`)`,
                );
            }
            if (!(await this.hasIndex(queryRunner, 'CATEGORY_ATTRIBUTES', 'IDX_CAT_ATTR_CATEGORY'))) {
                await queryRunner.query(
                    `CREATE INDEX \`IDX_CAT_ATTR_CATEGORY\` ON \`CATEGORY_ATTRIBUTES\` (\`CATEGORY_ID\`)`,
                );
            }
            if (!(await this.hasConstraint(queryRunner, 'CATEGORY_ATTRIBUTES', 'FK_CAT_ATTR_CATEGORY'))) {
                await queryRunner.query(`
                    ALTER TABLE \`CATEGORY_ATTRIBUTES\`
                    ADD CONSTRAINT \`FK_CAT_ATTR_CATEGORY\`
                        FOREIGN KEY (\`CATEGORY_ID\`) REFERENCES \`CATEGORIES\`(\`ID\`)
                        ON DELETE CASCADE
                `);
            }
            if (!(await this.hasConstraint(queryRunner, 'CATEGORY_ATTRIBUTES', 'CHK_CAT_ATTR_DATA_TYPE'))) {
                await queryRunner.query(
                    `ALTER TABLE \`CATEGORY_ATTRIBUTES\` ADD CONSTRAINT \`CHK_CAT_ATTR_DATA_TYPE\` CHECK (\`DATA_TYPE\` IN ('text', 'number', 'option'))`,
                );
            }
            if (!(await this.hasConstraint(queryRunner, 'CATEGORY_ATTRIBUTES', 'CHK_CAT_ATTR_IS_REQ'))) {
                await queryRunner.query(
                    `ALTER TABLE \`CATEGORY_ATTRIBUTES\` ADD CONSTRAINT \`CHK_CAT_ATTR_IS_REQ\` CHECK (\`IS_REQUIRED\` IN (0, 1))`,
                );
            }
            if (!(await this.hasConstraint(queryRunner, 'CATEGORY_ATTRIBUTES', 'CHK_CAT_ATTR_OPT_SRC'))) {
                await queryRunner.query(
                    `ALTER TABLE \`CATEGORY_ATTRIBUTES\` ADD CONSTRAINT \`CHK_CAT_ATTR_OPT_SRC\` CHECK (\`OPTION_SOURCE\` IN ('none', 'fixed', 'function'))`,
                );
            }
        }

        // ====================================================================
        // 3. PRODUCTS (Product Master + Core Procurement Columns)
        // ====================================================================
        if (!(await this.hasTable(queryRunner, 'PRODUCTS'))) {
            await queryRunner.query(`
                CREATE TABLE \`PRODUCTS\` (
                    \`ID\` INT NOT NULL AUTO_INCREMENT,
                    \`SKU\` VARCHAR(100) NOT NULL,
                    \`NAME\` VARCHAR(255) NOT NULL,
                    \`DESCRIPTION\` LONGTEXT NULL,
                    \`UNIT_CODE\` VARCHAR(20) NOT NULL DEFAULT 'Pce',
                    \`PRODUCT_TYPE\` VARCHAR(20) NOT NULL DEFAULT 'GOODS',
                    \`STATUS\` VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
                    \`CATEGORY_ID\` INT NULL,
                    \`DEFAULT_VENDOR_CODE\` VARCHAR(50) NULL,
                    \`LAST_PURCHASE_PRICE\` DECIMAL(14, 4) NULL DEFAULT 0.0000,
                    \`LAST_PURCHASE_CURRENCY\` VARCHAR(10) NULL DEFAULT 'Bt.',
                    \`LAST_PURCHASE_DATE\` DATE NULL,
                    \`EXTRA_ATTRIBUTES\` JSON DEFAULT (JSON_OBJECT()),
                    \`CREATED_AT\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    \`UPDATED_AT\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                    \`DELETED_AT\` TIMESTAMP NULL DEFAULT NULL,
                    PRIMARY KEY (\`ID\`),
                    UNIQUE KEY \`UK_PRODUCTS_SKU\` (\`SKU\`),
                    INDEX \`IDX_PRODUCTS_CATEGORY\` (\`CATEGORY_ID\`),
                    INDEX \`IDX_PRODUCTS_TYPE\` (\`PRODUCT_TYPE\`),
                    INDEX \`IDX_PRODUCTS_STATUS\` (\`STATUS\`),
                    INDEX \`IDX_PRODUCTS_VENDOR\` (\`DEFAULT_VENDOR_CODE\`),
                    INDEX \`IDX_PRODUCTS_DELETED_AT\` (\`DELETED_AT\`),
                    CONSTRAINT \`FK_PRODUCTS_CATEGORY\`
                        FOREIGN KEY (\`CATEGORY_ID\`) REFERENCES \`CATEGORIES\`(\`ID\`)
                        ON DELETE SET NULL,
                    CONSTRAINT \`CHK_PRODUCTS_TYPE\` CHECK (\`PRODUCT_TYPE\` IN ('GOODS', 'SERVICE', 'RENTAL')),
                    CONSTRAINT \`CHK_PRODUCTS_STATUS\` CHECK (\`STATUS\` IN ('ACTIVE', 'INACTIVE', 'DISCONTINUED'))
                ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
            `);
        } else {
            if (!(await this.hasColumn(queryRunner, 'PRODUCTS', 'UNIT_CODE'))) {
                await queryRunner.query(
                    `ALTER TABLE \`PRODUCTS\` ADD COLUMN \`UNIT_CODE\` VARCHAR(20) NOT NULL DEFAULT 'Pce' AFTER \`DESCRIPTION\``,
                );
            }
            if (!(await this.hasColumn(queryRunner, 'PRODUCTS', 'PRODUCT_TYPE'))) {
                await queryRunner.query(
                    `ALTER TABLE \`PRODUCTS\` ADD COLUMN \`PRODUCT_TYPE\` VARCHAR(20) NOT NULL DEFAULT 'GOODS' AFTER \`UNIT_CODE\``,
                );
            }
            if (!(await this.hasColumn(queryRunner, 'PRODUCTS', 'STATUS'))) {
                await queryRunner.query(
                    `ALTER TABLE \`PRODUCTS\` ADD COLUMN \`STATUS\` VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' AFTER \`PRODUCT_TYPE\``,
                );
            }
            if (!(await this.hasColumn(queryRunner, 'PRODUCTS', 'DEFAULT_VENDOR_CODE'))) {
                await queryRunner.query(
                    `ALTER TABLE \`PRODUCTS\` ADD COLUMN \`DEFAULT_VENDOR_CODE\` VARCHAR(50) NULL AFTER \`CATEGORY_ID\``,
                );
            }
            if (!(await this.hasColumn(queryRunner, 'PRODUCTS', 'LAST_PURCHASE_PRICE'))) {
                await queryRunner.query(
                    `ALTER TABLE \`PRODUCTS\` ADD COLUMN \`LAST_PURCHASE_PRICE\` DECIMAL(14, 4) NULL DEFAULT 0.0000 AFTER \`DEFAULT_VENDOR_CODE\``,
                );
            }
            if (!(await this.hasColumn(queryRunner, 'PRODUCTS', 'LAST_PURCHASE_CURRENCY'))) {
                await queryRunner.query(
                    `ALTER TABLE \`PRODUCTS\` ADD COLUMN \`LAST_PURCHASE_CURRENCY\` VARCHAR(10) NULL DEFAULT 'Bt.' AFTER \`LAST_PURCHASE_PRICE\``,
                );
            }
            if (!(await this.hasColumn(queryRunner, 'PRODUCTS', 'LAST_PURCHASE_DATE'))) {
                await queryRunner.query(
                    `ALTER TABLE \`PRODUCTS\` ADD COLUMN \`LAST_PURCHASE_DATE\` DATE NULL AFTER \`LAST_PURCHASE_CURRENCY\``,
                );
            }
            await queryRunner.query(
                `ALTER TABLE \`PRODUCTS\` MODIFY COLUMN \`EXTRA_ATTRIBUTES\` JSON DEFAULT (JSON_OBJECT())`,
            );
            if (!(await this.hasConstraint(queryRunner, 'PRODUCTS', 'FK_PRODUCTS_CATEGORY'))) {
                await queryRunner.query(`
                    ALTER TABLE \`PRODUCTS\`
                    ADD CONSTRAINT \`FK_PRODUCTS_CATEGORY\`
                        FOREIGN KEY (\`CATEGORY_ID\`) REFERENCES \`CATEGORIES\`(\`ID\`)
                        ON DELETE SET NULL
                `);
            }
            if (!(await this.hasConstraint(queryRunner, 'PRODUCTS', 'CHK_PRODUCTS_TYPE'))) {
                await queryRunner.query(
                    `ALTER TABLE \`PRODUCTS\` ADD CONSTRAINT \`CHK_PRODUCTS_TYPE\` CHECK (\`PRODUCT_TYPE\` IN ('GOODS', 'SERVICE', 'RENTAL'))`,
                );
            }
            if (!(await this.hasConstraint(queryRunner, 'PRODUCTS', 'CHK_PRODUCTS_STATUS'))) {
                await queryRunner.query(
                    `ALTER TABLE \`PRODUCTS\` ADD CONSTRAINT \`CHK_PRODUCTS_STATUS\` CHECK (\`STATUS\` IN ('ACTIVE', 'INACTIVE', 'DISCONTINUED'))`,
                );
            }
            for (const [idxName, col] of [
                ['IDX_PRODUCTS_CATEGORY', 'CATEGORY_ID'],
                ['IDX_PRODUCTS_TYPE', 'PRODUCT_TYPE'],
                ['IDX_PRODUCTS_STATUS', 'STATUS'],
                ['IDX_PRODUCTS_VENDOR', 'DEFAULT_VENDOR_CODE'],
                ['IDX_PRODUCTS_DELETED_AT', 'DELETED_AT'],
            ]) {
                if (!(await this.hasIndex(queryRunner, 'PRODUCTS', idxName))) {
                    await queryRunner.query(
                        `CREATE INDEX \`${idxName}\` ON \`PRODUCTS\` (\`${col}\`)`,
                    );
                }
            }
        }

        // ====================================================================
        // 4. QUOTATIONS (Vendor Quotation Header)
        // ====================================================================
        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS \`QUOTATIONS\` (
                \`ID\` INT NOT NULL AUTO_INCREMENT,
                \`QUOTATION_NO\` VARCHAR(100) NOT NULL,
                \`VENDOR_CODE\` VARCHAR(50) NOT NULL,
                \`VENDOR_NAME\` VARCHAR(255) NULL,
                \`QUOTATION_DATE\` DATE NOT NULL,
                \`VALID_FROM\` DATE NOT NULL,
                \`VALID_TO\` DATE NOT NULL,
                \`STATUS\` VARCHAR(20) NOT NULL DEFAULT 'DRAFT',
                \`APPROVED_BY\` VARCHAR(100) NULL,
                \`APPROVED_AT\` TIMESTAMP NULL DEFAULT NULL,
                \`DOCUMENT_URL\` VARCHAR(500) NULL,
                \`REMARKS\` LONGTEXT NULL,
                \`CREATED_AT\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY (\`ID\`),
                UNIQUE KEY \`UK_QUOTATION_NO_VENDOR\` (\`QUOTATION_NO\`, \`VENDOR_CODE\`),
                INDEX \`IDX_QUOTATIONS_VENDOR\` (\`VENDOR_CODE\`),
                INDEX \`IDX_QUOTATIONS_STATUS\` (\`STATUS\`),
                CONSTRAINT \`CHK_QUOTATION_STATUS\`
                    CHECK (\`STATUS\` IN ('DRAFT', 'PENDING', 'APPROVED', 'REJECTED', 'EXPIRED')),
                CONSTRAINT \`CHK_QUOTATION_VALID_DATES\`
                    CHECK (\`VALID_FROM\` <= \`VALID_TO\`)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
        `);

        // ====================================================================
        // 5. QUOTATION_ITEMS (Vendor Quotation Line Items)
        // ====================================================================
        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS \`QUOTATION_ITEMS\` (
                \`ID\` INT NOT NULL AUTO_INCREMENT,
                \`QUOTATION_ID\` INT NOT NULL,
                \`PRODUCT_ID\` INT NOT NULL,
                \`UNIT_CODE\` VARCHAR(20) NOT NULL,
                \`UNIT_PRICE\` DECIMAL(14, 4) NOT NULL,
                \`CURRENCY_CODE\` VARCHAR(10) NOT NULL DEFAULT 'Bt.',
                \`MIN_QUANTITY\` DECIMAL(12, 2) NOT NULL DEFAULT 1.00,
                \`LEAD_TIME_DAYS\` INT NULL DEFAULT 0,
                \`REMARKS\` VARCHAR(255) NULL,
                PRIMARY KEY (\`ID\`),
                INDEX \`IDX_QT_ITEMS_PROD\` (\`PRODUCT_ID\`),
                INDEX \`IDX_QT_ITEMS_QT\` (\`QUOTATION_ID\`),
                CONSTRAINT \`FK_QT_ITEMS_QUOTATION\`
                    FOREIGN KEY (\`QUOTATION_ID\`) REFERENCES \`QUOTATIONS\`(\`ID\`)
                    ON DELETE CASCADE,
                CONSTRAINT \`FK_QT_ITEMS_PRODUCT\`
                    FOREIGN KEY (\`PRODUCT_ID\`) REFERENCES \`PRODUCTS\`(\`ID\`)
                    ON DELETE CASCADE,
                CONSTRAINT \`CHK_QT_ITEMS_UNIT_PRICE\` CHECK (\`UNIT_PRICE\` > 0),
                CONSTRAINT \`CHK_QT_ITEMS_MIN_QTY\` CHECK (\`MIN_QUANTITY\` >= 1)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
        `);

        // ====================================================================
        // 6. PRODUCT_PRICES (Price Master / Purchasing Info Record)
        // ====================================================================
        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS \`PRODUCT_PRICES\` (
                \`ID\` INT NOT NULL AUTO_INCREMENT,
                \`PRODUCT_ID\` INT NOT NULL,
                \`VENDOR_CODE\` VARCHAR(50) NOT NULL,
                \`QUOTATION_ITEM_ID\` INT NULL,
                \`UNIT_CODE\` VARCHAR(20) NOT NULL,
                \`UNIT_PRICE\` DECIMAL(14, 4) NOT NULL,
                \`CURRENCY_CODE\` VARCHAR(10) NOT NULL DEFAULT 'Bt.',
                \`MIN_QUANTITY\` DECIMAL(12, 2) NOT NULL DEFAULT 1.00,
                \`VALID_FROM\` DATE NOT NULL,
                \`VALID_TO\` DATE NOT NULL,
                \`IS_ACTIVE\` TINYINT(1) NOT NULL DEFAULT 1,
                \`IS_PREFERRED_VENDOR\` TINYINT(1) NOT NULL DEFAULT 0,
                \`CREATED_AT\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                \`UPDATED_AT\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                PRIMARY KEY (\`ID\`),
                INDEX \`IDX_PROD_PRICES_LOOKUP\` (\`PRODUCT_ID\`, \`VENDOR_CODE\`, \`IS_ACTIVE\`, \`VALID_FROM\`, \`VALID_TO\`),
                CONSTRAINT \`FK_PROD_PRICES_PRODUCT\`
                    FOREIGN KEY (\`PRODUCT_ID\`) REFERENCES \`PRODUCTS\`(\`ID\`)
                    ON DELETE CASCADE,
                CONSTRAINT \`FK_PROD_PRICES_QT_ITEM\`
                    FOREIGN KEY (\`QUOTATION_ITEM_ID\`) REFERENCES \`QUOTATION_ITEMS\`(\`ID\`)
                    ON DELETE SET NULL,
                CONSTRAINT \`CHK_PROD_PRICES_ACTIVE\` CHECK (\`IS_ACTIVE\` IN (0, 1)),
                CONSTRAINT \`CHK_PROD_PRICES_PREF\` CHECK (\`IS_PREFERRED_VENDOR\` IN (0, 1)),
                CONSTRAINT \`CHK_PROD_PRICES_VALID_DATES\` CHECK (\`VALID_FROM\` <= \`VALID_TO\`),
                CONSTRAINT \`CHK_PROD_PRICES_UNIT_PRICE\` CHECK (\`UNIT_PRICE\` > 0),
                CONSTRAINT \`CHK_PROD_PRICES_MIN_QTY\` CHECK (\`MIN_QUANTITY\` >= 1)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
        `);

        // ====================================================================
        // 7. PRODUCT_PRICE_HISTORY (Immutable Price Change Audit Log)
        // ====================================================================
        await queryRunner.query(`
            CREATE TABLE IF NOT EXISTS \`PRODUCT_PRICE_HISTORY\` (
                \`ID\` INT NOT NULL AUTO_INCREMENT,
                \`PRODUCT_PRICE_ID\` INT NOT NULL,
                \`PRODUCT_ID\` INT NOT NULL,
                \`VENDOR_CODE\` VARCHAR(50) NOT NULL,
                \`QUOTATION_ID\` INT NULL,
                \`OLD_PRICE\` DECIMAL(14, 4) NULL,
                \`NEW_PRICE\` DECIMAL(14, 4) NOT NULL,
                \`CURRENCY_CODE\` VARCHAR(10) NOT NULL,
                \`CHANGE_REASON\` VARCHAR(255) NULL,
                \`EFFECTIVE_DATE\` DATE NOT NULL,
                \`CHANGED_BY\` VARCHAR(100) NOT NULL,
                \`CHANGED_AT\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY (\`ID\`),
                INDEX \`IDX_PRICE_HIST_PROD\` (\`PRODUCT_ID\`, \`VENDOR_CODE\`)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE IF EXISTS \`PRODUCT_PRICE_HISTORY\``);
        await queryRunner.query(`DROP TABLE IF EXISTS \`PRODUCT_PRICES\``);
        await queryRunner.query(`DROP TABLE IF EXISTS \`QUOTATION_ITEMS\``);
        await queryRunner.query(`DROP TABLE IF EXISTS \`QUOTATIONS\``);
        await queryRunner.query(`DROP TABLE IF EXISTS \`PRODUCTS\``);
        await queryRunner.query(`DROP TABLE IF EXISTS \`CATEGORY_ATTRIBUTES\``);
        await queryRunner.query(`DROP TABLE IF EXISTS \`CATEGORIES\``);
    }
}
