import {
    Entity,
    Column,
    PrimaryGeneratedColumn,
    JoinColumn,
    ManyToOne,
    Index,
    Unique,
    CreateDateColumn,
    UpdateDateColumn,
    DeleteDateColumn,
} from 'typeorm';
import { Category } from './CATEGORIES.entity';

export enum ProductType {
    GOODS = 'GOODS',
    SERVICE = 'SERVICE',
    RENTAL = 'RENTAL',
}

export enum ProductStatus {
    ACTIVE = 'ACTIVE',
    INACTIVE = 'INACTIVE',
    DISCONTINUED = 'DISCONTINUED',
}

export interface LegacyTracking {
    expense_type?: string;
    expense_desc?: string;
    category_type?: string;
    catalog_id?: string;
    account_code?: string;
    [key: string]: unknown;
}

export interface ProductImageItem {
    storedName: string;
    originalName: string;
    mimeType: string;
    size: number;
    url: string;
    isPrimary?: boolean;
}

export interface ProductExtraAttributes {
    legacy_tracking?: LegacyTracking;
    images?: ProductImageItem[];
    [key: string]: unknown;
}

/**
 * Procurement Product Master entity (Core Procurement Columns + Dynamic JSON Attributes).
 */
@Entity({ name: 'PRODUCTS', schema: 'PURSYS', database: 'pursys' })
@Unique('UK_PRODUCTS_SKU', ['SKU'])
export class Product {
    @PrimaryGeneratedColumn({ name: 'ID' })
    ID: number;

    @Column({ name: 'SKU', type: 'varchar', length: 100 })
    SKU: string;

    @Column({ name: 'NAME', type: 'varchar', length: 255 })
    NAME: string;

    @Column({ name: 'DESCRIPTION', nullable: true })
    DESCRIPTION: string | null;

    @Column({ name: 'UNIT_CODE', type: 'varchar', length: 20, default: 'Pce' })
    UNIT_CODE: string;

    @Index('IDX_PRODUCTS_TYPE')
    @Column({
        name: 'PRODUCT_TYPE',
        type: 'varchar',
        length: 20,
        default: ProductType.GOODS,
    })
    PRODUCT_TYPE: ProductType;

    @Index('IDX_PRODUCTS_STATUS')
    @Column({
        name: 'STATUS',
        type: 'varchar',
        length: 20,
        default: ProductStatus.ACTIVE,
    })
    STATUS: ProductStatus;

    @Index('IDX_PRODUCTS_CATEGORY')
    @Column({ name: 'CATEGORY_ID', type: 'int', nullable: true })
    CATEGORY_ID: number | null;

    @Index('IDX_PRODUCTS_VENDOR')
    @Column({ name: 'DEFAULT_VENDOR_CODE', type: 'varchar', length: 50, nullable: true })
    DEFAULT_VENDOR_CODE: string | null;

    @Column({
        name: 'LAST_PURCHASE_PRICE',
        type: 'decimal',
        precision: 14,
        scale: 4,
        nullable: true,
        default: 0,
        transformer: {
            to: (value: number | null | undefined) => value,
            from: (value: string | number | null) =>
                value === null || value === undefined ? null : Number(value),
        },
    })
    LAST_PURCHASE_PRICE: number | null;

    @Column({
        name: 'LAST_PURCHASE_CURRENCY',
        type: 'varchar',
        length: 10,
        nullable: true,
        default: 'Bt.',
    })
    LAST_PURCHASE_CURRENCY: string | null;

    @Column({ name: 'LAST_PURCHASE_DATE', type: 'date', nullable: true })
    LAST_PURCHASE_DATE: string | Date | null;

    @Column({ name: 'EXTRA_ATTRIBUTES', type: 'json', nullable: true })
    EXTRA_ATTRIBUTES: ProductExtraAttributes | null;

    @Column({ name: 'IS_VENDING', type: 'varchar', length: 1, nullable: true })
    IS_VENDING: string | null;

    @CreateDateColumn({ name: 'CREATED_AT', type: 'timestamp' })
    CREATED_AT: Date;

    @UpdateDateColumn({ name: 'UPDATED_AT', type: 'timestamp' })
    UPDATED_AT: Date;

    @Index('IDX_PRODUCTS_DELETED_AT')
    @DeleteDateColumn({ name: 'DELETED_AT', type: 'timestamp', nullable: true })
    DELETED_AT: Date | null;

    @ManyToOne(() => Category, { nullable: true, onDelete: 'SET NULL' })
    @JoinColumn({ name: 'CATEGORY_ID', referencedColumnName: 'CATEGORY_ID' })
    category?: Category | null;
}
