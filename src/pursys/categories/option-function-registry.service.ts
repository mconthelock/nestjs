import { BadRequestException, Injectable, Logger, Optional } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

export interface OptionItem {
    value: string;
    label: string;
}

export type OptionResolverFn = () => Promise<OptionItem[]>;

@Injectable()
export class OptionFunctionRegistryService {
    private readonly logger = new Logger(OptionFunctionRegistryService.name);
    private readonly registry = new Map<string, OptionResolverFn>();

    constructor(
        @Optional()
        @InjectDataSource('mitsuConnection')
        private readonly dataSource?: DataSource,
    ) {
        this.registerBuiltins();
    }

    private registerBuiltins(): void {
        this.register('getUnitCodes', async () => [
            { value: 'Pce', label: 'Pce (Piece)' },
            { value: 'Set', label: 'Set' },
            { value: 'Box', label: 'Box' },
            { value: 'Pack', label: 'Pack' },
            { value: 'Roll', label: 'Roll' },
            { value: 'Kg', label: 'Kg (Kilogram)' },
            { value: 'M', label: 'M (Meter)' },
            { value: 'L', label: 'L (Liter)' },
            { value: 'Job', label: 'Job' },
            { value: 'Month', label: 'Month' },
            { value: 'Year', label: 'Year' },
        ]);

        this.register('getCurrencies', async () => [
            { value: 'Bt.', label: 'THB (Bt.)' },
            { value: 'USD', label: 'USD' },
            { value: 'JPY', label: 'JPY' },
            { value: 'EUR', label: 'EUR' },
            { value: 'SGD', label: 'SGD' },
        ]);

        this.register('getProductTypes', async () => [
            { value: 'GOODS', label: 'Goods' },
            { value: 'SERVICE', label: 'Service' },
            { value: 'RENTAL', label: 'Rental' },
        ]);

        this.register('getActiveVendors', async () => {
            if (!this.dataSource?.isInitialized) {
                return [];
            }
            try {
                const isOracle = this.dataSource.options.type === 'oracle';
                const sql = isOracle
                    ? `SELECT VND_ID AS "code", VND_NAME AS "name"
                       FROM PURSYS.VENDORS
                       WHERE VND_STATUS = 1
                       ORDER BY VND_NAME ASC
                       FETCH FIRST 500 ROWS ONLY`
                    : `SELECT VND_ID AS code, VND_NAME AS name
                       FROM \`pursys\`.\`VENDORS\`
                       WHERE VND_STATUS = 1
                       ORDER BY VND_NAME ASC
                       LIMIT 500`;
                const rows: Array<{ code: string; name: string }> = await this.dataSource.query(sql);
                return rows.map((r) => ({
                    value: String(r.code),
                    label: r.name ? `${r.code} - ${r.name}` : String(r.code),
                }));
            } catch (err: any) {
                this.logger.warn(`getActiveVendors fallback (query failed): ${err?.message}`);
                return [];
            }
        });
    }

    register(name: string, fn: OptionResolverFn): void {
        if (this.registry.has(name)) {
            this.logger.warn(`Option function '${name}' re-registered`);
        }
        this.registry.set(name, fn);
    }

    has(name: string): boolean {
        return this.registry.has(name);
    }

    listNames(): string[] {
        return Array.from(this.registry.keys()).sort();
    }

    async resolve(name: string): Promise<OptionItem[]> {
        const fn = this.registry.get(name);
        if (!fn) {
            throw new BadRequestException(
                `Unregistered option function '${name}'. Allowed functions: ${this.listNames().join(', ')}`,
            );
        }
        return fn();
    }
}
