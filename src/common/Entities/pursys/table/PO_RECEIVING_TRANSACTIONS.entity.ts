import {
    Column,
    CreateDateColumn,
    Entity,
    Index,
    PrimaryGeneratedColumn,
    Unique,
    UpdateDateColumn,
} from 'typeorm';
import { numericTransformer } from 'src/common/utils/typeorm-transformers';

export enum ReceivingSourceSystem {
    AS400_ITH = 'AS400_ITH',
    WH_SYSTEM = 'WH_SYSTEM',
}

export enum ReceivingHandoverStatus {
    ARRIVED_AT_WH = 'ARRIVED_AT_WH',
    READY_FOR_ISSUE = 'READY_FOR_ISSUE',
    ISSUED_TO_DEPT = 'ISSUED_TO_DEPT',
}

@Entity({
    name: 'PO_RECEIVING_TRANSACTIONS',
    schema: 'PURSYS',
    database: 'pursys',
})
@Unique('UK_PO_RCV_TX_SOURCE', ['SOURCE_SYSTEM', 'SOURCE_TX_ID'])
@Index('IDX_PO_RCV_PO_NO', ['PO_NO'])
@Index('IDX_PO_RCV_ORD_ID', ['ORD_ID'])
@Index('IDX_PO_RCV_DEPT_DATE', ['DEPT_CODE', 'RECEIVED_AT'])
@Index('IDX_PO_RCV_INVOICE', ['INVOICE_NO'])
export class PoReceivingTransaction {
    @PrimaryGeneratedColumn({ name: 'ID' })
    ID: number;

    @Column({ name: 'SOURCE_SYSTEM', type: 'varchar', length: 30 })
    SOURCE_SYSTEM: string;

    @Column({ name: 'SOURCE_TX_ID', type: 'varchar', length: 150 })
    SOURCE_TX_ID: string;

    @Column({ name: 'ORD_ID', type: 'int', nullable: true })
    ORD_ID: number | null;

    @Column({ name: 'ORDD_ID', type: 'int', nullable: true })
    ORDD_ID: number | null;

    @Column({ name: 'PO_NO', type: 'varchar', length: 50 })
    PO_NO: string;

    @Column({ name: 'PO_LINE_NO', type: 'int', nullable: true })
    PO_LINE_NO: number | null;

    @Column({ name: 'PR_NO', type: 'varchar', length: 50, nullable: true })
    PR_NO: string | null;

    @Column({ name: 'DEPT_CODE', type: 'varchar', length: 30, nullable: true })
    DEPT_CODE: string | null;

    @Column({
        name: 'REQUESTER_EMPNO',
        type: 'varchar',
        length: 20,
        nullable: true,
    })
    REQUESTER_EMPNO: string | null;

    @Column({
        name: 'VENDOR_CODE',
        type: 'varchar',
        length: 50,
        nullable: true,
    })
    VENDOR_CODE: string | null;

    @Column({
        name: 'VENDOR_NAME',
        type: 'varchar',
        length: 255,
        nullable: true,
    })
    VENDOR_NAME: string | null;

    @Column({ name: 'ITEM_CODE', type: 'varchar', length: 60 })
    ITEM_CODE: string;

    @Column({
        name: 'ITEM_DESC',
        type: 'varchar',
        length: 256,
        nullable: true,
    })
    ITEM_DESC: string | null;

    @Column({
        name: 'QTY',
        type: 'decimal',
        precision: 18,
        scale: 4,
        default: 0,
        transformer: numericTransformer,
    })
    QTY: number;

    @Column({ name: 'UNIT', type: 'varchar', length: 20, nullable: true })
    UNIT: string | null;

    @Column({
        name: 'WAREHOUSE_CODE',
        type: 'varchar',
        length: 30,
        nullable: true,
    })
    WAREHOUSE_CODE: string | null;

    @Column({
        name: 'LOCATION_CODE',
        type: 'varchar',
        length: 50,
        nullable: true,
    })
    LOCATION_CODE: string | null;

    @Column({ name: 'LOT_NO', type: 'varchar', length: 60, nullable: true })
    LOT_NO: string | null;

    @Column({
        name: 'INVOICE_NO',
        type: 'varchar',
        length: 80,
        nullable: true,
    })
    INVOICE_NO: string | null;

    @Column({ name: 'DOC_NO', type: 'varchar', length: 80, nullable: true })
    DOC_NO: string | null;

    @Column({
        name: 'HANDOVER_STATUS',
        type: 'varchar',
        length: 30,
        default: ReceivingHandoverStatus.ARRIVED_AT_WH,
    })
    HANDOVER_STATUS: string;

    @Column({ name: 'PO_STATUS', type: 'int', nullable: true })
    PO_STATUS: number | null;

    @Column({ name: 'RECEIVED_AT', type: 'timestamp' })
    RECEIVED_AT: Date;

    @Column({
        name: 'RECORDED_BY',
        type: 'varchar',
        length: 50,
        nullable: true,
    })
    RECORDED_BY: string | null;

    @Column({ name: 'RAW_PAYLOAD', type: 'text', nullable: true })
    RAW_PAYLOAD: string | null;

    @CreateDateColumn({ name: 'CREATED_AT', type: 'timestamp' })
    CREATED_AT: Date;

    @UpdateDateColumn({ name: 'UPDATED_AT', type: 'timestamp' })
    UPDATED_AT: Date;
}
