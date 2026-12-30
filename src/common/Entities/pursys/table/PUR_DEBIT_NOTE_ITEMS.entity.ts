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
import { PurDebitNote } from './PUR_DEBIT_NOTES.entity';

@Entity({ name: 'PUR_DEBIT_NOTE_ITEMS', schema: 'PURSYS', database: 'pursys' })
@Index('IDX_PURDBNI_DBN', ['DEBIT_NOTE_ID'])
@Index('IDX_PURDBNI_ORDD', ['ORDD_ID'])
export class PurDebitNoteItem {
    @PrimaryGeneratedColumn({ name: 'ID', type: 'int' })
    ID: number;

    @Column({ name: 'DEBIT_NOTE_ID', type: 'int' })
    DEBIT_NOTE_ID: number;

    @Column({ name: 'CLAIM_SLIP_ITEM_ID', type: 'int', nullable: true })
    CLAIM_SLIP_ITEM_ID: number | null;

    @Column({ name: 'ORDD_ID', type: 'int' })
    ORDD_ID: number;

    @Column({ name: 'PO_LINE_NO', type: 'int', nullable: true })
    PO_LINE_NO: number | null;

    @Column({ name: 'ITEM_CODE', type: 'varchar', length: 50 })
    ITEM_CODE: string;

    @Column({ name: 'ITEM_DESC', type: 'varchar', length: 256, nullable: true })
    ITEM_DESC: string | null;

    @Column({
        name: 'ORIGINAL_PO_QTY',
        type: 'decimal',
        precision: 18,
        scale: 4,
    })
    ORIGINAL_PO_QTY: number;

    @Column({ name: 'DBN_QTY', type: 'decimal', precision: 18, scale: 4 })
    DBN_QTY: number;

    @Column({ name: 'NEW_PO_QTY', type: 'decimal', precision: 18, scale: 4 })
    NEW_PO_QTY: number;

    @Column({ name: 'UNIT', type: 'varchar', length: 20, nullable: true })
    UNIT: string | null;

    @Column({
        name: 'UNIT_PRICE',
        type: 'decimal',
        precision: 18,
        scale: 4,
        default: 0,
    })
    UNIT_PRICE: number;

    @Column({
        name: 'LINE_AMOUNT',
        type: 'decimal',
        precision: 18,
        scale: 4,
        default: 0,
    })
    LINE_AMOUNT: number;

    @CreateDateColumn({ name: 'CREATED_AT', type: 'datetime' })
    CREATED_AT: Date;

    @UpdateDateColumn({ name: 'UPDATED_AT', type: 'datetime' })
    UPDATED_AT: Date;

    @ManyToOne(() => PurDebitNote, (dn) => dn.items, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'DEBIT_NOTE_ID', referencedColumnName: 'ID' })
    debitNote: PurDebitNote;
}
