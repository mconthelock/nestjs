import {
    Column,
    CreateDateColumn,
    Entity,
    Index,
    JoinColumn,
    ManyToOne,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
} from 'typeorm';
import { Product } from './PRODUCTS.entity';
import { QuotationItem } from './QUOTATION_ITEMS.entity';

const numericTransformer = {
    to: (value: number | null | undefined) => value,
    from: (value: string | number | null) =>
        value === null || value === undefined ? null : Number(value),
};

const boolIntTransformer = {
    to: (value: boolean | number | undefined) => (value ? 1 : 0),
    from: (value: number | boolean | null) => Boolean(value),
};

@Entity({ name: 'PRODUCT_PRICES', schema: 'PURSYS', database: 'pursys' })
@Index('IDX_PROD_PRICES_LOOKUP', [
    'PRODUCT_ID',
    'VENDOR_CODE',
    'IS_ACTIVE',
    'VALID_FROM',
    'VALID_TO',
])
export class ProductPrice {
    @PrimaryGeneratedColumn({ name: 'ID' })
    ID: number;

    @Column({ name: 'PRODUCT_ID', type: 'int' })
    PRODUCT_ID: number;

    @Column({ name: 'VENDOR_CODE', type: 'varchar', length: 50 })
    VENDOR_CODE: string;

    @Column({ name: 'QUOTATION_ITEM_ID', type: 'int', nullable: true })
    QUOTATION_ITEM_ID: number | null;

    @Column({ name: 'UNIT_CODE', type: 'varchar', length: 20 })
    UNIT_CODE: string;

    @Column({
        name: 'UNIT_PRICE',
        type: 'decimal',
        precision: 14,
        scale: 4,
        transformer: numericTransformer,
    })
    UNIT_PRICE: number;

    @Column({ name: 'CURRENCY_CODE', type: 'varchar', length: 10, default: 'Bt.' })
    CURRENCY_CODE: string;

    @Column({
        name: 'MIN_QUANTITY',
        type: 'decimal',
        precision: 12,
        scale: 2,
        default: 1,
        transformer: numericTransformer,
    })
    MIN_QUANTITY: number;

    @Column({ name: 'VALID_FROM', type: 'date' })
    VALID_FROM: string;

    @Column({ name: 'VALID_TO', type: 'date' })
    VALID_TO: string;

    @Column({
        name: 'IS_ACTIVE',
        type: 'tinyint',
        width: 1,
        default: 1,
        transformer: boolIntTransformer,
    })
    IS_ACTIVE: boolean;

    @Column({
        name: 'IS_PREFERRED_VENDOR',
        type: 'tinyint',
        width: 1,
        default: 0,
        transformer: boolIntTransformer,
    })
    IS_PREFERRED_VENDOR: boolean;

    @CreateDateColumn({ name: 'CREATED_AT', type: 'timestamp' })
    CREATED_AT: Date;

    @UpdateDateColumn({ name: 'UPDATED_AT', type: 'timestamp' })
    UPDATED_AT: Date;

    @ManyToOne(() => Product, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'PRODUCT_ID', referencedColumnName: 'ID' })
    product?: Product;

    @ManyToOne(() => QuotationItem, { nullable: true, onDelete: 'SET NULL' })
    @JoinColumn({ name: 'QUOTATION_ITEM_ID', referencedColumnName: 'ID' })
    quotationItem?: QuotationItem | null;
}
