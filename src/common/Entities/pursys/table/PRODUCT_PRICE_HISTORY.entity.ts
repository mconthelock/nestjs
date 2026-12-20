import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

const numericTransformer = {
    to: (value: number | null | undefined) => value,
    from: (value: string | number | null) =>
        value === null || value === undefined ? null : Number(value),
};

@Entity({ name: 'PRODUCT_PRICE_HISTORY', schema: 'PURSYS', database: 'pursys' })
@Index('IDX_PRICE_HIST_PROD', ['PRODUCT_ID', 'VENDOR_CODE'])
export class ProductPriceHistory {
    @PrimaryGeneratedColumn({ name: 'ID' })
    ID: number;

    @Column({ name: 'PRODUCT_PRICE_ID', type: 'int' })
    PRODUCT_PRICE_ID: number;

    @Column({ name: 'PRODUCT_ID', type: 'int' })
    PRODUCT_ID: number;

    @Column({ name: 'VENDOR_CODE', type: 'varchar', length: 50 })
    VENDOR_CODE: string;

    @Column({ name: 'QUOTATION_ID', type: 'int', nullable: true })
    QUOTATION_ID: number | null;

    @Column({
        name: 'OLD_PRICE',
        type: 'decimal',
        precision: 14,
        scale: 4,
        nullable: true,
        transformer: numericTransformer,
    })
    OLD_PRICE: number | null;

    @Column({
        name: 'NEW_PRICE',
        type: 'decimal',
        precision: 14,
        scale: 4,
        transformer: numericTransformer,
    })
    NEW_PRICE: number;

    @Column({ name: 'CURRENCY_CODE', type: 'varchar', length: 10 })
    CURRENCY_CODE: string;

    @Column({ name: 'CHANGE_REASON', type: 'varchar', length: 255, nullable: true })
    CHANGE_REASON: string | null;

    @Column({ name: 'EFFECTIVE_DATE', type: 'date' })
    EFFECTIVE_DATE: string;

    @Column({ name: 'CHANGED_BY', type: 'varchar', length: 100 })
    CHANGED_BY: string;

    @CreateDateColumn({ name: 'CHANGED_AT', type: 'timestamp' })
    CHANGED_AT: Date;
}
