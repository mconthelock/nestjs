import { MigrationInterface, QueryRunner } from 'typeorm';

export class AlignCategoriesOracleColumns1766200002000 implements MigrationInterface {
    name = 'AlignCategoriesOracleColumns1766200002000';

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

    public async up(queryRunner: QueryRunner): Promise<void> {
        if (!(await this.hasColumn(queryRunner, 'CATEGORIES', 'ID'))) {
            return;
        }

        if (await this.hasConstraint(queryRunner, 'CATEGORY_ATTRIBUTES', 'FK_CAT_ATTR_CATEGORY')) {
            await queryRunner.query(
                `ALTER TABLE \`CATEGORY_ATTRIBUTES\` DROP FOREIGN KEY \`FK_CAT_ATTR_CATEGORY\``,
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
            `ALTER TABLE \`CATEGORIES\` CHANGE COLUMN \`ID\` \`CATEGORY_ID\` INT NOT NULL AUTO_INCREMENT`,
        );
        if (await this.hasColumn(queryRunner, 'CATEGORIES', 'NAME')) {
            await queryRunner.query(
                `ALTER TABLE \`CATEGORIES\` CHANGE COLUMN \`NAME\` \`CATEGORY_NAME\` VARCHAR(255) NOT NULL`,
            );
        }

        await queryRunner.query(`
            ALTER TABLE \`CATEGORIES\`
            ADD CONSTRAINT \`FK_CATEGORIES_PARENT\`
                FOREIGN KEY (\`PARENT_ID\`) REFERENCES \`CATEGORIES\`(\`CATEGORY_ID\`)
                ON DELETE CASCADE
        `);
        await queryRunner.query(`
            ALTER TABLE \`CATEGORY_ATTRIBUTES\`
            ADD CONSTRAINT \`FK_CAT_ATTR_CATEGORY\`
                FOREIGN KEY (\`CATEGORY_ID\`) REFERENCES \`CATEGORIES\`(\`CATEGORY_ID\`)
                ON DELETE CASCADE
        `);
        await queryRunner.query(`
            ALTER TABLE \`PRODUCTS\`
            ADD CONSTRAINT \`FK_PRODUCTS_CATEGORY\`
                FOREIGN KEY (\`CATEGORY_ID\`) REFERENCES \`CATEGORIES\`(\`CATEGORY_ID\`)
                ON DELETE SET NULL
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        if (!(await this.hasColumn(queryRunner, 'CATEGORIES', 'CATEGORY_ID'))) {
            return;
        }

        if (await this.hasConstraint(queryRunner, 'CATEGORY_ATTRIBUTES', 'FK_CAT_ATTR_CATEGORY')) {
            await queryRunner.query(
                `ALTER TABLE \`CATEGORY_ATTRIBUTES\` DROP FOREIGN KEY \`FK_CAT_ATTR_CATEGORY\``,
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

        await queryRunner.query(`
            ALTER TABLE \`CATEGORIES\`
            ADD CONSTRAINT \`FK_CATEGORIES_PARENT\`
                FOREIGN KEY (\`PARENT_ID\`) REFERENCES \`CATEGORIES\`(\`ID\`)
                ON DELETE CASCADE
        `);
        await queryRunner.query(`
            ALTER TABLE \`CATEGORY_ATTRIBUTES\`
            ADD CONSTRAINT \`FK_CAT_ATTR_CATEGORY\`
                FOREIGN KEY (\`CATEGORY_ID\`) REFERENCES \`CATEGORIES\`(\`ID\`)
                ON DELETE CASCADE
        `);
        await queryRunner.query(`
            ALTER TABLE \`PRODUCTS\`
            ADD CONSTRAINT \`FK_PRODUCTS_CATEGORY\`
                FOREIGN KEY (\`CATEGORY_ID\`) REFERENCES \`CATEGORIES\`(\`ID\`)
                ON DELETE SET NULL
        `);
    }
}
