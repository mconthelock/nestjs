import {
    Column,
    Entity,
    PrimaryColumn,
    JoinColumn,
    OneToOne,
    OneToMany,
    ManyToOne,
} from 'typeorm';
import { FORM } from './FORM.entity';
import { ISDEV_REQUEST } from './ISDEV_REQUEST.entity';
import { ISDEV_DEVELOPER } from './ISDEV_DEVELOPER.entity';
import { ISFORM3_SCHEDULE } from './ISFORM3_SCHEDULE.entity';
import { User } from 'src/common/Entities/amec/views/user.entity';

@Entity({ name: 'ISFORM3_REQUEST', schema: 'WEBFORM', database: 'webform' })
export class ISFORM3_REQUEST {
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

    @Column()
    REF_NFRMNO: number;

    @Column()
    REF_VORGNO: string;

    @Column()
    REF_CYEAR: string;

    @Column()
    REF_CYEAR2: string;

    @Column()
    REF_NRUNNO: number;

    @Column()
    REF_DEV_SEQ: number;

    @Column()
    DEV_PIC: string;

    @Column({ nullable: true })
    APPROVER_EMPNO: string;

    @Column({ nullable: true })
    DEV_TITLE: string;

    @Column({ nullable: true })
    PLAN_START_DATE: Date;

    @Column({ nullable: true })
    PLAN_END_DATE: Date;

    @Column({ type: 'decimal', precision: 7, scale: 2, default: 0 })
    TOTAL_PLAN_HOURS: number;

    @Column({ nullable: true })
    ACTUAL_START_DATE: Date;

    @Column({ nullable: true })
    ACTUAL_END_DATE: Date;

    @Column({ type: 'decimal', precision: 7, scale: 2, nullable: true, default: 0 })
    TOTAL_ACTUAL_HOURS: number;

    @Column({ default: 0 })
    STATUS: number;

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

    @OneToOne(() => FORM)
    @JoinColumn([
        { name: 'NFRMNO', referencedColumnName: 'NFRMNO' },
        { name: 'VORGNO', referencedColumnName: 'VORGNO' },
        { name: 'CYEAR', referencedColumnName: 'CYEAR' },
        { name: 'CYEAR2', referencedColumnName: 'CYEAR2' },
        { name: 'NRUNNO', referencedColumnName: 'NRUNNO' },
    ])
    form: FORM;

    @ManyToOne(() => ISDEV_REQUEST)
    @JoinColumn([
        { name: 'REF_NFRMNO', referencedColumnName: 'NFRMNO' },
        { name: 'REF_VORGNO', referencedColumnName: 'VORGNO' },
        { name: 'REF_CYEAR', referencedColumnName: 'CYEAR' },
        { name: 'REF_CYEAR2', referencedColumnName: 'CYEAR2' },
        { name: 'REF_NRUNNO', referencedColumnName: 'NRUNNO' },
    ])
    form1: ISDEV_REQUEST;

    @ManyToOne(() => ISDEV_DEVELOPER)
    @JoinColumn([
        { name: 'REF_NFRMNO', referencedColumnName: 'NFRMNO' },
        { name: 'REF_VORGNO', referencedColumnName: 'VORGNO' },
        { name: 'REF_CYEAR', referencedColumnName: 'CYEAR' },
        { name: 'REF_CYEAR2', referencedColumnName: 'CYEAR2' },
        { name: 'REF_NRUNNO', referencedColumnName: 'NRUNNO' },
        { name: 'REF_DEV_SEQ', referencedColumnName: 'DEV_SEQ' },
    ])
    developerAssign: ISDEV_DEVELOPER;

    @ManyToOne(() => User)
    @JoinColumn([{ name: 'DEV_PIC', referencedColumnName: 'SEMPNO' }])
    developerInfo: User;

    @ManyToOne(() => User)
    @JoinColumn([{ name: 'APPROVER_EMPNO', referencedColumnName: 'SEMPNO' }])
    approverInfo: User;

    @OneToMany(() => ISFORM3_SCHEDULE, (schedule) => schedule.request)
    schedules: ISFORM3_SCHEDULE[];
}
