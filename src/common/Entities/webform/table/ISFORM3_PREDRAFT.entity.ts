import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity({ name: 'ISFORM3_PREDRAFT', schema: 'WEBFORM', database: 'webform' })
export class ISFORM3_PREDRAFT {
    @PrimaryColumn()
    REF_NFRMNO: number;

    @PrimaryColumn()
    REF_VORGNO: string;

    @PrimaryColumn()
    REF_CYEAR: string;

    @PrimaryColumn()
    REF_CYEAR2: string;

    @PrimaryColumn()
    REF_NRUNNO: number;

    @PrimaryColumn()
    DEV_PIC: string;

    @PrimaryColumn()
    SEQ_NO: number;

    @Column()
    START_DATE: Date;

    @Column()
    END_DATE: Date;

    @Column()
    TASK_DETAIL: string;

    @Column({ type: 'decimal', precision: 7, scale: 2, default: 0 })
    PLAN_HOURS: number;

    @Column({ type: 'decimal', precision: 7, scale: 2, nullable: true })
    ACTUAL_HOURS: number;

    @Column({ default: 'TODO' })
    TASK_STATUS: string;

    @Column({ default: 0 })
    PROGRESS: number;

    @Column({ nullable: true })
    REMARK: string;

    @Column({ nullable: true })
    CREATED_BY: string;

    @Column({ nullable: true })
    CREATED_AT: Date;

    @Column({ nullable: true })
    UPDATED_BY: string;

    @Column({ nullable: true })
    UPDATED_AT: Date;
}
