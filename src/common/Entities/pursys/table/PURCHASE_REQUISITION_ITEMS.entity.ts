import {
    Column,
    Entity,
    Index,
    JoinColumn,
    ManyToOne,
    PrimaryGeneratedColumn,
} from 'typeorm';
import { numericTransformer } from 'src/common/utils/typeorm-transformers';
import { PurchaseRequisition } from './PURCHASE_REQUISITIONS.entity';
import { QuotationItem } from './QUOTATION_ITEMS.entity';
import { Product } from './PRODUCTS.entity';
import { BudgetLine } from './BUDGET_LINES.entity';

@Entity({
    name: 'PURCHASE_REQUISITION_ITEMS',
    schema: 'PURSYS',
    database: 'pursys',
})
@Index('IDX_PR_ITEMS_PR', ['PR_ID', 'LINE_NO'])
@Index('IDX_PR_ITEMS_QT_ITEM', ['QUOTATION_ITEM_ID'])
@Index('IDX_PR_ITEMS_BUDGET_LINE', ['BUDGET_LINE_ID'])
export class PurchaseRequisitionItem {
    @PrimaryGeneratedColumn({ name: 'ID' })
    ID: number;

    @Column({ name: 'PR_ID', type: 'int' })
    PR_ID: number;

    @Column({ name: 'LINE_NO', type: 'int' })
    LINE_NO: number;

    @Column({ name: 'QUOTATION_ITEM_ID', type: 'int' })
    QUOTATION_ITEM_ID: number;

    @Column({ name: 'PRODUCT_ID', type: 'int' })
    PRODUCT_ID: number;

    @Index('IDX_PR_ITEMS_VENDOR')
    @Column({ name: 'VENDOR_CODE', type: 'varchar', length: 50, nullable: true })
    VENDOR_CODE?: string | null;

    @Column({ name: 'VENDOR_NAME', type: 'varchar', length: 255, nullable: true })
    VENDOR_NAME?: string | null;

    @Column({ name: 'SKU_SNAPSHOT', type: 'varchar', length: 100 })
    SKU_SNAPSHOT: string;

    @Column({ name: 'PRODUCT_NAME_SNAPSHOT', type: 'varchar', length: 255 })
    PRODUCT_NAME_SNAPSHOT: string;

    @Column({ name: 'UNIT_CODE', type: 'varchar', length: 20 })
    UNIT_CODE: string;

    @Column({
        name: 'QUANTITY',
        type: 'decimal',
        precision: 12,
        scale: 2,
        transformer: numericTransformer,
    })
    QUANTITY: number;

    @Column({
        name: 'UNIT_PRICE',
        type: 'decimal',
        precision: 14,
        scale: 4,
        transformer: numericTransformer,
    })
    UNIT_PRICE: number;

    @Column({ name: 'CURRENCY_CODE', type: 'varchar', length: 10, default: 'THB' })
    CURRENCY_CODE: string;

    @Column({
        name: 'LINE_TOTAL',
        type: 'decimal',
        precision: 18,
        scale: 2,
        transformer: numericTransformer,
    })
    LINE_TOTAL: number;

    @Column({
        name: 'LINE_TOTAL_THB',
        type: 'decimal',
        precision: 18,
        scale: 2,
        transformer: numericTransformer,
    })
    LINE_TOTAL_THB: number;

    @Column({ name: 'LEAD_TIME_DAYS', type: 'int', nullable: true, default: 0 })
    LEAD_TIME_DAYS: number | null;

    @Column({ name: 'REQUIRED_DATE', type: 'date', nullable: true })
    REQUIRED_DATE: string | null;

    @Column({ name: 'BUDGET_LINE_ID', type: 'int' })
    BUDGET_LINE_ID: number;

    @Column({
        name: 'PO_ORDERED_QTY',
        type: 'decimal',
        precision: 12,
        scale: 2,
        default: 0,
        transformer: numericTransformer,
    })
    PO_ORDERED_QTY: number;

    @Column({ name: 'REMARKS', type: 'varchar', length: 255, nullable: true })
    REMARKS: string | null;

    @ManyToOne(() => PurchaseRequisition, (pr) => pr.items, {
        onDelete: 'CASCADE',
    })
    @JoinColumn({ name: 'PR_ID', referencedColumnName: 'ID' })
    purchaseRequisition?: PurchaseRequisition;

    @ManyToOne(() => QuotationItem)
    @JoinColumn({ name: 'QUOTATION_ITEM_ID', referencedColumnName: 'ID' })
    quotationItem?: QuotationItem;

    @ManyToOne(() => Product)
    @JoinColumn({ name: 'PRODUCT_ID', referencedColumnName: 'ID' })
    product?: Product;

    @ManyToOne(() => BudgetLine)
    @JoinColumn({ name: 'BUDGET_LINE_ID', referencedColumnName: 'ID' })
    budgetLine?: BudgetLine;
}
