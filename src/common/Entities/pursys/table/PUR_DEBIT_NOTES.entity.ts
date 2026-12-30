import {
    Column,
    CreateDateColumn,
    Entity,
    Index,
    OneToMany,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
} from 'typeorm';
import { PurDebitNoteItem } from './PUR_DEBIT_NOTE_ITEMS.entity';

export enum PurDebitNoteStatus {
    DRAFT = 'DRAFT',
    PENDING_APPROVAL = 'PENDING_APPROVAL',
    APPROVED = 'APPROVED',
    COMPLETED = 'COMPLETED',
    REJECTED = 'REJECTED',
    CANCELLED = 'CANCELLED',
    SYNC_FAILED = 'SYNC_FAILED',
}

@Entity({ name: 'PUR_DEBIT_NOTES', schema: 'PURSYS', database: 'pursys' })
@Index('UK_PURDBN_NO', ['DBN_NO'], { unique: true })
@Index('IDX_PURDBN_WF_KEY', ['WF_FORM_KEY'])
@Index('IDX_PURDBN_SCL_NO', ['SCL_NO'])
@Index('IDX_PURDBN_ORD_ID', ['ORD_ID'])
@Index('IDX_PURDBN_STATUS', ['STATUS'])
export class PurDebitNote {
    @PrimaryGeneratedColumn({ name: 'ID', type: 'int' })
    ID: number;

    @Column({ name: 'DBN_NO', type: 'varchar', length: 50 })
    DBN_NO: string;

    @Column({ name: 'NFRMNO', type: 'int', nullable: true })
    NFRMNO: number | null;

    @Column({ name: 'VORGNO', type: 'varchar', length: 20, nullable: true })
    VORGNO: string | null;

    @Column({ name: 'CYEAR', type: 'varchar', length: 10, nullable: true })
    CYEAR: string | null;

    @Column({ name: 'CYEAR2', type: 'varchar', length: 10, nullable: true })
    CYEAR2: string | null;

    @Column({ name: 'NRUNNO', type: 'int', nullable: true })
    NRUNNO: number | null;

    @Column({ name: 'WF_FORM_KEY', type: 'varchar', length: 80, nullable: true })
    WF_FORM_KEY: string | null;

    @Column({ name: 'CLAIM_SLIP_ID', type: 'int', nullable: true })
    CLAIM_SLIP_ID: number | null;

    @Column({ name: 'SCL_NO', type: 'varchar', length: 50 })
    SCL_NO: string;

    @Column({ name: 'MAIN_CSID', type: 'int', nullable: true })
    MAIN_CSID: number | null;

    @Column({ name: 'ORD_ID', type: 'int' })
    ORD_ID: number;

    @Column({ name: 'PO_NO', type: 'varchar', length: 32 })
    PO_NO: string;

    @Column({ name: 'VENDOR_CODE', type: 'varchar', length: 20 })
    VENDOR_CODE: string;

    @Column({ name: 'INVOICE_NO', type: 'varchar', length: 100, nullable: true })
    INVOICE_NO: string | null;

    @Column({
        name: 'VENDOR_CN_NO',
        type: 'varchar',
        length: 100,
        nullable: true,
    })
    VENDOR_CN_NO: string | null;

    @Column({ name: 'CURRENCY', type: 'varchar', length: 10, default: 'THB' })
    CURRENCY: string;

    @Column({
        name: 'SUBTOTAL_AMOUNT',
        type: 'decimal',
        precision: 18,
        scale: 4,
        default: 0,
    })
    SUBTOTAL_AMOUNT: number;

    @Column({
        name: 'VAT_RATE',
        type: 'decimal',
        precision: 5,
        scale: 2,
        default: 0,
    })
    VAT_RATE: number;

    @Column({
        name: 'VAT_AMOUNT',
        type: 'decimal',
        precision: 18,
        scale: 4,
        default: 0,
    })
    VAT_AMOUNT: number;

    @Column({
        name: 'TOTAL_AMOUNT',
        type: 'decimal',
        precision: 18,
        scale: 4,
        default: 0,
    })
    TOTAL_AMOUNT: number;

    @Column({
        name: 'STATUS',
        type: 'varchar',
        length: 40,
        default: PurDebitNoteStatus.DRAFT,
    })
    STATUS: string;

    @Column({ name: 'REASON', type: 'varchar', length: 1000, nullable: true })
    REASON: string | null;

    @Column({ name: 'REQUESTER_EMPNO', type: 'varchar', length: 20 })
    REQUESTER_EMPNO: string;

    @Column({ name: 'APPROVED_BY', type: 'varchar', length: 20, nullable: true })
    APPROVED_BY: string | null;

    @Column({ name: 'APPROVED_AT', type: 'datetime', nullable: true })
    APPROVED_AT: Date | null;

    @Column({ name: 'PO_ADJUSTED_AT', type: 'datetime', nullable: true })
    PO_ADJUSTED_AT: Date | null;

    @Column({ name: 'ACC_NOTIFIED_AT', type: 'datetime', nullable: true })
    ACC_NOTIFIED_AT: Date | null;

    @Column({
        name: 'SYNC_ERROR',
        type: 'varchar',
        length: 1000,
        nullable: true,
    })
    SYNC_ERROR: string | null;

    @CreateDateColumn({ name: 'CREATED_AT', type: 'datetime' })
    CREATED_AT: Date;

    @UpdateDateColumn({ name: 'UPDATED_AT', type: 'datetime' })
    UPDATED_AT: Date;

    @OneToMany(() => PurDebitNoteItem, (item) => item.debitNote)
    items: PurDebitNoteItem[];
}
