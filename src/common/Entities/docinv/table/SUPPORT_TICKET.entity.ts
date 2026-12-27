import {
    Column,
    CreateDateColumn,
    Entity,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
} from 'typeorm';

export type SupportChannel = 'PHONE' | 'EMAIL' | 'WALK_IN' | 'CHAT';
export type SupportPriority = 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';
export type SupportStatus =
    | 'OPEN'
    | 'IN_PROGRESS'
    | 'PENDING_USER'
    | 'CLOSED'
    | 'ESCALATED';

@Entity({ name: 'SUPPORT_TICKET', schema: 'DOCINV', database: 'docinv' })
export class SUPPORT_TICKET {
    @PrimaryGeneratedColumn()
    TICKET_ID: number;

    @Column()
    TICKET_CODE: string;

    @Column({ default: 'PHONE' })
    CHANNEL: SupportChannel;

    @Column({ default: 'SOFTWARE' })
    CATEGORY: string;

    @Column({ default: 'NORMAL' })
    PRIORITY: SupportPriority;

    @Column({ default: 'CLOSED' })
    STATUS: SupportStatus;

    @Column()
    SUBJECT: string;

    @Column({ nullable: true })
    DESCRIPTION: string;

    @Column({ nullable: true })
    REQUESTER_EMPNO: string;

    @Column({ nullable: true })
    REQUESTER_NAME: string;

    @Column({ nullable: true })
    REQUESTER_DEPT: string;

    @Column({ nullable: true })
    REQUESTER_EXT: string;

    @Column({ nullable: true })
    SYSTEM_NAME: string;

    @Column({ nullable: true })
    PC_NAME: string;

    @Column()
    SUPPORT_PIC: string;

    @Column({ nullable: true })
    SUPPORT_PIC_NAME: string;

    @Column({ nullable: true })
    SEC_CODE: string;

    @Column({ type: 'date' })
    RECEIVED_DATE: Date;

    @Column({ type: 'date', nullable: true })
    RESOLVED_DATE: Date;

    @Column({ type: 'decimal', precision: 8, scale: 2, default: 0.25 })
    ACTUAL_HOURS: number;

    @Column({ nullable: true })
    ROOT_CAUSE: string;

    @Column({ nullable: true })
    ACTION_TAKEN: string;

    @Column({ nullable: true })
    REF_FORM_NO: string;

    @Column({ default: 'SYSTEM' })
    CREATED_BY: string;

    @CreateDateColumn({ name: 'CREATED_AT', default: () => 'CURRENT_TIMESTAMP' })
    CREATED_AT: Date;

    @Column({ default: 'SYSTEM' })
    UPDATED_BY: string;

    @UpdateDateColumn({ name: 'UPDATED_AT', default: () => 'CURRENT_TIMESTAMP' })
    UPDATED_AT: Date;
}
