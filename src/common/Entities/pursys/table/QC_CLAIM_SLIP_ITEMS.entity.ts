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
import { QcClaimSlip } from './QC_CLAIM_SLIPS.entity';

@Entity({ name: 'QC_CLAIM_SLIP_ITEMS', schema: 'PURSYS', database: 'pursys' })
@Index('IDX_QCSCLI_CLAIM', ['CLAIM_SLIP_ID'])
@Index('IDX_QCSCLI_ORDD', ['ORDD_ID'])
export class QcClaimSlipItem {
    @PrimaryGeneratedColumn({ name: 'ID', type: 'int' })
    ID: number;

    @Column({ name: 'CLAIM_SLIP_ID', type: 'int' })
    CLAIM_SLIP_ID: number;

    @Column({ name: 'ORDD_ID', type: 'int' })
    ORDD_ID: number;

    @Column({ name: 'PO_LINE_NO', type: 'int', nullable: true })
    PO_LINE_NO: number | null;

    @Column({ name: 'ITEM_CODE', type: 'varchar', length: 50 })
    ITEM_CODE: string;

    @Column({ name: 'ITEM_DESC', type: 'varchar', length: 256, nullable: true })
    ITEM_DESC: string | null;

    @Column({
        name: 'RECEIVED_QTY',
        type: 'decimal',
        precision: 18,
        scale: 4,
        default: 0,
    })
    RECEIVED_QTY: number;

    @Column({ name: 'REJECT_QTY', type: 'decimal', precision: 18, scale: 4 })
    REJECT_QTY: number;

    @Column({
        name: 'REPLACEMENT_RECEIVED_QTY',
        type: 'decimal',
        precision: 18,
        scale: 4,
        default: 0,
    })
    REPLACEMENT_RECEIVED_QTY: number;

    @Column({
        name: 'DEBIT_NOTE_QTY',
        type: 'decimal',
        precision: 18,
        scale: 4,
        default: 0,
    })
    DEBIT_NOTE_QTY: number;

    @Column({ name: 'UNIT', type: 'varchar', length: 20, nullable: true })
    UNIT: string | null;

    @Column({
        name: 'UNIT_PRICE',
        type: 'decimal',
        precision: 18,
        scale: 4,
        nullable: true,
    })
    UNIT_PRICE: number | null;

    @Column({ name: 'CURRENCY', type: 'varchar', length: 10, nullable: true })
    CURRENCY: string | null;

    @Column({
        name: 'ESTIMATED_CLAIM_AMOUNT',
        type: 'decimal',
        precision: 18,
        scale: 4,
        nullable: true,
    })
    ESTIMATED_CLAIM_AMOUNT: number | null;

    @Column({ name: 'TROUBLE_CODE', type: 'varchar', length: 50, nullable: true })
    TROUBLE_CODE: string | null;

    @Column({ name: 'MODEL_CODE', type: 'varchar', length: 50, nullable: true })
    MODEL_CODE: string | null;

    @Column({
        name: 'DEFECT_DETAIL',
        type: 'varchar',
        length: 1000,
        nullable: true,
    })
    DEFECT_DETAIL: string | null;

    @CreateDateColumn({ name: 'CREATED_AT', type: 'datetime' })
    CREATED_AT: Date;

    @UpdateDateColumn({ name: 'UPDATED_AT', type: 'datetime' })
    UPDATED_AT: Date;

    @ManyToOne(() => QcClaimSlip, (slip) => slip.items, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'CLAIM_SLIP_ID', referencedColumnName: 'ID' })
    claimSlip: QcClaimSlip;
}
