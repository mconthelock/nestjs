import { Column, Entity, PrimaryColumn, ManyToOne, JoinColumn } from 'typeorm';
import { ISFORM3_REQUEST } from './ISFORM3_REQUEST.entity';

@Entity({ name: 'ISFORM3_SCHEDULE', schema: 'WEBFORM', database: 'webform' })
export class ISFORM3_SCHEDULE {
    @PrimaryColumn()
    NFRMNO: number;

    @PrimaryColumn()
    VORGNO: string;

    @PrimaryColumn()
    CYEAR: string;

    @PrimaryColumn()
    CYEAR2: string;

    @PrimaryColumn()
    NRUNNO: number;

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

    @ManyToOne(() => ISFORM3_REQUEST, (req) => req.schedules)
    @JoinColumn([
        { name: 'NFRMNO', referencedColumnName: 'NFRMNO' },
        { name: 'VORGNO', referencedColumnName: 'VORGNO' },
        { name: 'CYEAR', referencedColumnName: 'CYEAR' },
        { name: 'CYEAR2', referencedColumnName: 'CYEAR2' },
        { name: 'NRUNNO', referencedColumnName: 'NRUNNO' },
    ])
    request: ISFORM3_REQUEST;
}
