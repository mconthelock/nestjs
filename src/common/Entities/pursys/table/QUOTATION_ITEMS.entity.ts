import {
    Column,
    Entity,
    Index,
    JoinColumn,
    ManyToOne,
    PrimaryGeneratedColumn,
} from 'typeorm';
import { Quotation } from './QUOTATIONS.entity';
import { Product } from './PRODUCTS.entity';

const numericTransformer = {
    to: (value: number | null | undefined) => value,
    from: (value: string | number | null) =>
        value === null || value === undefined ? null : Number(value),
};

@Entity({ name: 'QUOTATION_ITEMS', schema: 'PURSYS', database: 'pursys' })
export class QuotationItem {
    @PrimaryGeneratedColumn({ name: 'ID' })
    ID: number;

    @Index('IDX_QT_ITEMS_QT')
    @Column({ name: 'QUOTATION_ID', type: 'int' })
    QUOTATION_ID: number;

    @Index('IDX_QT_ITEMS_PROD')
    @Column({ name: 'PRODUCT_ID', type: 'int' })
    PRODUCT_ID: number;

    @Index('IDX_QT_ITEMS_VENDOR')
    @Column({ name: 'VENDOR_CODE', type: 'varchar', length: 50, nullable: true })
    VENDOR_CODE?: string | null;

    @Column({ name: 'VENDOR_NAME', type: 'varchar', length: 255, nullable: true })
    VENDOR_NAME?: string | null;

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

    @Column({ name: 'LEAD_TIME_DAYS', type: 'int', nullable: true, default: 0 })
    LEAD_TIME_DAYS: number | null;

    @Column({ name: 'REMARKS', type: 'varchar', length: 255, nullable: true })
    REMARKS: string | null;

    @ManyToOne(() => Quotation, (quotation) => quotation.items, {
        onDelete: 'CASCADE',
    })
    @JoinColumn({ name: 'QUOTATION_ID', referencedColumnName: 'ID' })
    quotation?: Quotation;

    @ManyToOne(() => Product, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'PRODUCT_ID', referencedColumnName: 'ID' })
    product?: Product;
}
