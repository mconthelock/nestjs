import {
    Column,
    CreateDateColumn,
    Entity,
    Index,
    OneToMany,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
} from 'typeorm';
import { QcClaimSlipItem } from './QC_CLAIM_SLIP_ITEMS.entity';

export enum QcClaimStatus {
    DRAFT = 'DRAFT',
    PENDING_APPROVAL = 'PENDING_APPROVAL',
    ISSUED_TO_VENDOR = 'ISSUED_TO_VENDOR',
    WAITING_REPLACEMENT = 'WAITING_REPLACEMENT',
    WAITING_DEBIT_NOTE = 'WAITING_DEBIT_NOTE',
    CLOSED_BY_REPLACEMENT = 'CLOSED_BY_REPLACEMENT',
    CLOSED_BY_DEBIT_NOTE = 'CLOSED_BY_DEBIT_NOTE',
    REJECTED = 'REJECTED',
    CANCELLED = 'CANCELLED',
}

export const OPEN_QC_CLAIM_STATUSES: QcClaimStatus[] = [
    QcClaimStatus.ISSUED_TO_VENDOR,
    QcClaimStatus.WAITING_REPLACEMENT,
    QcClaimStatus.WAITING_DEBIT_NOTE,
];

@Entity({ name: 'QC_CLAIM_SLIPS', schema: 'PURSYS', database: 'pursys' })
@Index('UK_QCSCL_NO', ['SCL_NO'], { unique: true })
@Index('IDX_QCSCL_WF_KEY', ['WF_FORM_KEY'])
@Index('IDX_QCSCL_MAIN_CSID', ['MAIN_CSID'])
@Index('IDX_QCSCL_ORD_ID', ['ORD_ID'])
@Index('IDX_QCSCL_PO_NO', ['PO_NO'])
@Index('IDX_QCSCL_STATUS', ['STATUS'])
export class QcClaimSlip {
    @PrimaryGeneratedColumn({ name: 'ID', type: 'int' })
    ID: number;

    @Column({ name: 'SCL_NO', type: 'varchar', length: 50 })
    SCL_NO: string;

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

    @Column({ name: 'MAIN_CSID', type: 'int', nullable: true })
    MAIN_CSID: number | null;

    @Column({ name: 'MAIN_CSNUM', type: 'varchar', length: 50, nullable: true })
    MAIN_CSNUM: string | null;

    @Column({ name: 'ORD_ID', type: 'int' })
    ORD_ID: number;

    @Column({ name: 'PO_NO', type: 'varchar', length: 32 })
    PO_NO: string;

    @Column({ name: 'VENDOR_CODE', type: 'varchar', length: 20 })
    VENDOR_CODE: string;

    @Column({ name: 'INVOICE_NO', type: 'varchar', length: 100, nullable: true })
    INVOICE_NO: string | null;

    @Column({ name: 'DEPT_CODE', type: 'varchar', length: 20, nullable: true })
    DEPT_CODE: string | null;

    @Column({
        name: 'STATUS',
        type: 'varchar',
        length: 40,
        default: QcClaimStatus.DRAFT,
    })
    STATUS: string;

    @Column({
        name: 'RESOLUTION_TYPE',
        type: 'varchar',
        length: 30,
        nullable: true,
    })
    RESOLUTION_TYPE: string | null;

    @Column({
        name: 'VENDOR_STATUS',
        type: 'varchar',
        length: 40,
        nullable: true,
    })
    VENDOR_STATUS: string | null;

    @Column({ name: 'REPLACEMENT_DUE_DATE', type: 'datetime', nullable: true })
    REPLACEMENT_DUE_DATE: Date | null;

    @Column({ name: 'AMEC_OPINION', type: 'varchar', length: 500, nullable: true })
    AMEC_OPINION: string | null;

    @Column({ name: 'REMARK', type: 'varchar', length: 1000, nullable: true })
    REMARK: string | null;

    @Column({ name: 'REQUESTER_EMPNO', type: 'varchar', length: 20 })
    REQUESTER_EMPNO: string;

    @Column({ name: 'APPROVED_BY', type: 'varchar', length: 20, nullable: true })
    APPROVED_BY: string | null;

    @Column({ name: 'APPROVED_AT', type: 'datetime', nullable: true })
    APPROVED_AT: Date | null;

    @Column({ name: 'VENDOR_RESPONDED_AT', type: 'datetime', nullable: true })
    VENDOR_RESPONDED_AT: Date | null;

    @Column({ name: 'CLOSED_AT', type: 'datetime', nullable: true })
    CLOSED_AT: Date | null;

    @CreateDateColumn({ name: 'CREATED_AT', type: 'datetime' })
    CREATED_AT: Date;

    @UpdateDateColumn({ name: 'UPDATED_AT', type: 'datetime' })
    UPDATED_AT: Date;

    @OneToMany(() => QcClaimSlipItem, (item) => item.claimSlip)
    items: QcClaimSlipItem[];
}
