import {
    Column,
    CreateDateColumn,
    Entity,
    Index,
    JoinColumn,
    ManyToOne,
    OneToMany,
    PrimaryGeneratedColumn,
    Unique,
    UpdateDateColumn,
} from 'typeorm';
import {
    boolIntTransformer,
    numericTransformer,
} from 'src/common/utils/typeorm-transformers';
import { Quotation } from './QUOTATIONS.entity';
import { PurchaseRequisitionItem } from './PURCHASE_REQUISITION_ITEMS.entity';
import { PurchaseRequisitionLog } from './PURCHASE_REQUISITION_LOGS.entity';

export enum PurchaseRequisitionStatus {
    DRAFT = 'DRAFT',
    PENDING_APPROVAL = 'PENDING_APPROVAL',
    RETURNED = 'RETURNED',
    APPROVED = 'APPROVED',
    REJECTED = 'REJECTED',
    CANCELLED = 'CANCELLED',
    CONVERTED_TO_PO = 'CONVERTED_TO_PO',
}

export enum PrApprovalGroup {
    REQ_START = 'REQ_START',
    REQ_GRP = 'REQ_GRP',
    BUDGET_GRP = 'BUDGET_GRP',
    PUR_GRP = 'PUR_GRP',
}

@Entity({
    name: 'PURCHASE_REQUISITIONS',
    schema: 'PURSYS',
    database: 'pursys',
})
@Unique('UK_PR_NO', ['PR_NO'])
@Index('IDX_PR_QUOTATION', ['QUOTATION_ID'])
@Index('IDX_PR_STATUS', ['STATUS'])
@Index('IDX_PR_REQUESTER', ['REQUESTER_EMPNO'])
@Index('IDX_PR_COST_CENTER', ['COST_CENTER_ID'])
@Index('IDX_PR_WEBFORM_KEY', [
    'FORM_NFRMNO',
    'FORM_VORGNO',
    'FORM_CYEAR',
    'FORM_CYEAR2',
    'FORM_NRUNNO',
])
export class PurchaseRequisition {
    @PrimaryGeneratedColumn({ name: 'ID' })
    ID: number;

    @Column({ name: 'PR_NO', type: 'varchar', length: 50 })
    PR_NO: string;

    @Column({ name: 'QUOTATION_ID', type: 'int' })
    QUOTATION_ID: number;

    @Column({ name: 'QUOTATION_NO', type: 'varchar', length: 100 })
    QUOTATION_NO: string;

    @Column({ name: 'QUOTATION_VALID_TO', type: 'date' })
    QUOTATION_VALID_TO: string;

    @Column({ name: 'VENDOR_CODE', type: 'varchar', length: 50 })
    VENDOR_CODE: string;

    @Column({ name: 'VENDOR_NAME', type: 'varchar', length: 255, nullable: true })
    VENDOR_NAME: string | null;

    @Column({ name: 'REQUESTER_EMPNO', type: 'varchar', length: 20 })
    REQUESTER_EMPNO: string;

    @Column({ name: 'INPUTER_EMPNO', type: 'varchar', length: 20 })
    INPUTER_EMPNO: string;

    @Column({ name: 'DIV_ID', type: 'varchar', length: 30, nullable: true })
    DIV_ID: string | null;

    @Column({ name: 'DEPT_ID', type: 'varchar', length: 30, nullable: true })
    DEPT_ID: string | null;

    @Column({ name: 'COST_CENTER_ID', type: 'varchar', length: 30 })
    COST_CENTER_ID: string;

    @Column({ name: 'WAREHOUSE_ID', type: 'int', nullable: true })
    WAREHOUSE_ID: number | null;

    @Column({ name: 'PR_DATE', type: 'date' })
    PR_DATE: string;

    @Column({ name: 'REQUIRED_DATE', type: 'date' })
    REQUIRED_DATE: string;

    @Column({ name: 'CURRENCY_CODE', type: 'varchar', length: 10, default: 'THB' })
    CURRENCY_CODE: string;

    @Column({
        name: 'EXCHANGE_RATE',
        type: 'decimal',
        precision: 18,
        scale: 6,
        default: 1,
        transformer: numericTransformer,
    })
    EXCHANGE_RATE: number;

    @Column({
        name: 'SUBTOTAL_AMOUNT',
        type: 'decimal',
        precision: 18,
        scale: 2,
        default: 0,
        transformer: numericTransformer,
    })
    SUBTOTAL_AMOUNT: number;

    @Column({
        name: 'TOTAL_AMOUNT_THB',
        type: 'decimal',
        precision: 18,
        scale: 2,
        default: 0,
        transformer: numericTransformer,
    })
    TOTAL_AMOUNT_THB: number;

    @Column({
        name: 'IS_OVER_BUDGET_WARN',
        type: 'smallint',
        default: 0,
        transformer: boolIntTransformer,
    })
    IS_OVER_BUDGET_WARN: boolean;

    @Column({
        name: 'STATUS',
        type: 'varchar',
        length: 25,
        default: PurchaseRequisitionStatus.DRAFT,
    })
    STATUS: PurchaseRequisitionStatus;

    @Column({
        name: 'CURRENT_APPROVAL_GROUP',
        type: 'varchar',
        length: 20,
        nullable: true,
    })
    CURRENT_APPROVAL_GROUP: PrApprovalGroup | null;

    @Column({ name: 'FORM_NFRMNO', type: 'int', nullable: true })
    FORM_NFRMNO: number | null;

    @Column({ name: 'FORM_VORGNO', type: 'varchar', length: 20, nullable: true })
    FORM_VORGNO: string | null;

    @Column({ name: 'FORM_CYEAR', type: 'varchar', length: 4, nullable: true })
    FORM_CYEAR: string | null;

    @Column({ name: 'FORM_CYEAR2', type: 'varchar', length: 4, nullable: true })
    FORM_CYEAR2: string | null;

    @Column({ name: 'FORM_NRUNNO', type: 'int', nullable: true })
    FORM_NRUNNO: number | null;

    @Column({ name: 'FORM_NO', type: 'varchar', length: 50, nullable: true })
    FORM_NO: string | null;

    @Column({
        name: 'BUDGET_REQ_FORM_NO',
        type: 'varchar',
        length: 100,
        nullable: true,
    })
    BUDGET_REQ_FORM_NO?: string | null;

    @Column({ name: 'PURPOSE', type: 'varchar', length: 500 })
    PURPOSE: string;

    @Column({ name: 'REMARKS', nullable: true })
    REMARKS: string | null;

    @Column({
        name: 'ASSIGNED_BUYER_EMPNO',
        type: 'varchar',
        length: 20,
        nullable: true,
    })
    ASSIGNED_BUYER_EMPNO: string | null;

    @Column({ name: 'APPROVED_BY', type: 'varchar', length: 20, nullable: true })
    APPROVED_BY: string | null;

    @Column({ name: 'APPROVED_AT', type: 'timestamp', nullable: true })
    APPROVED_AT: Date | null;

    @Column({ name: 'PARENT_PR_ID', type: 'int', nullable: true })
    PARENT_PR_ID: number | null;

    @Column({ name: 'VERSION', type: 'int', default: 1 })
    VERSION: number;

    @CreateDateColumn({ name: 'CREATED_AT', type: 'timestamp' })
    CREATED_AT: Date;

    @UpdateDateColumn({ name: 'UPDATED_AT', type: 'timestamp' })
    UPDATED_AT: Date;

    @ManyToOne(() => Quotation)
    @JoinColumn({ name: 'QUOTATION_ID', referencedColumnName: 'ID' })
    quotation?: Quotation;

    @OneToMany(() => PurchaseRequisitionItem, (item) => item.purchaseRequisition, {
        cascade: true,
    })
    items?: PurchaseRequisitionItem[];

    @OneToMany(() => PurchaseRequisitionLog, (log) => log.purchaseRequisition)
    logs?: PurchaseRequisitionLog[];
}
