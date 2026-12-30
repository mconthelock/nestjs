import {
    Column,
    CreateDateColumn,
    Entity,
    Index,
    JoinColumn,
    ManyToOne,
    PrimaryGeneratedColumn,
} from 'typeorm';
import { PurchaseRequisition } from './PURCHASE_REQUISITIONS.entity';

export enum PrLogEventType {
    SUBMITTED = 'SUBMITTED',
    RETURNED = 'RETURNED',
    EDITED_ON_RETURN = 'EDITED_ON_RETURN',
    RESUBMITTED = 'RESUBMITTED',
    APPROVED = 'APPROVED',
    PO_CREATED = 'PO_CREATED',
    REJECTED = 'REJECTED',
    CANCELLED = 'CANCELLED',
}

export enum PrLogSourceApp {
    PROCUREMENT = 'PROCUREMENT',
    FORM = 'FORM',
}

@Entity({
    name: 'PURCHASE_REQUISITION_LOGS',
    schema: 'PURSYS',
    database: 'pursys',
})
@Index('IDX_PR_LOGS_PR', ['PR_ID', 'CREATED_AT'])
export class PurchaseRequisitionLog {
    @PrimaryGeneratedColumn({ name: 'ID' })
    ID: number;

    @Column({ name: 'PR_ID', type: 'int' })
    PR_ID: number;

    @Column({ name: 'EVENT_TYPE', type: 'varchar', length: 30 })
    EVENT_TYPE: PrLogEventType;

    @Column({ name: 'ACTOR_EMPNO', type: 'varchar', length: 20 })
    ACTOR_EMPNO: string;

    @Column({
        name: 'SOURCE_APP',
        type: 'varchar',
        length: 20,
        default: PrLogSourceApp.PROCUREMENT,
    })
    SOURCE_APP: PrLogSourceApp;

    @Column({ name: 'REVISION_NO', type: 'int', default: 1 })
    REVISION_NO: number;

    @Column({ name: 'DIFF_SUMMARY_JSON', nullable: true })
    DIFF_SUMMARY_JSON: string | null;

    @Column({ name: 'REMARK', type: 'varchar', length: 500, nullable: true })
    REMARK: string | null;

    @CreateDateColumn({ name: 'CREATED_AT', type: 'timestamp' })
    CREATED_AT: Date;

    @ManyToOne(() => PurchaseRequisition, (pr) => pr.logs, {
        onDelete: 'CASCADE',
    })
    @JoinColumn({ name: 'PR_ID', referencedColumnName: 'ID' })
    purchaseRequisition?: PurchaseRequisition;
}
