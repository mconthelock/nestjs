import {
    Column,
    Entity,
    JoinColumn,
    ManyToOne,
    OneToMany,
    OneToOne,
    PrimaryColumn,
} from 'typeorm';
import { FORM } from './FORM.entity';
import { ISDEV_REQUEST } from './ISDEV_REQUEST.entity';
import { ISFORM4_ACTUAL_BENEFIT } from './ISFORM4_ACTUAL_BENEFIT.entity';
import { User } from 'src/common/Entities/amec/views/user.entity';

@Entity({ name: 'ISFORM4_REQUEST', schema: 'WEBFORM', database: 'webform' })
export class ISFORM4_REQUEST {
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

    @Column({ type: 'decimal', precision: 10, scale: 2, default: 0 })
    TOTAL_DEV_HOURS: number;

    @Column({ type: 'decimal', precision: 14, scale: 2, default: 0 })
    DEV_LABOR_COST: number;

    @Column({ type: 'decimal', precision: 14, scale: 2, default: 0 })
    INVESTMENT_COST: number;

    @Column({ type: 'decimal', precision: 14, scale: 2, default: 0 })
    TOTAL_PROJECT_COST: number;

    @Column({ type: 'decimal', precision: 14, scale: 2, default: 0 })
    EST_BENEFIT_KBAHT: number;

    @Column({ type: 'decimal', precision: 14, scale: 2, default: 0 })
    EST_NET_BENEFIT_KBAHT: number;

    @Column({ type: 'decimal', precision: 14, scale: 2, nullable: true })
    ACTUAL_BENEFIT_KBAHT: number | null;

    @Column({ type: 'decimal', precision: 14, scale: 2, nullable: true })
    ACTUAL_NET_BENEFIT_KBAHT: number | null;

    @Column({ nullable: true })
    EVALUATION_RESULT: string | null;

    @Column({ nullable: true })
    ACTUAL_USAGE_NOTE: string | null;

    @Column({ nullable: true })
    REMARK: string | null;

    @Column({ nullable: true })
    PROJECT_COMPLETED_AT: Date | null;

    @Column({ nullable: true })
    EVALUATED_BY: string | null;

    @Column({ nullable: true })
    EVALUATED_AT: Date | null;

    @Column({ default: 1 })
    STATUS: number;

    @Column({ nullable: true })
    CREATED_BY: string | null;

    @Column({ nullable: true })
    CREATED_AT: Date;

    @Column({ nullable: true })
    UPDATED_BY: string | null;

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

    @OneToMany(() => ISFORM4_ACTUAL_BENEFIT, (ab) => ab.request)
    actualBenefits: ISFORM4_ACTUAL_BENEFIT[];

    @ManyToOne(() => User)
    @JoinColumn([{ name: 'EVALUATED_BY', referencedColumnName: 'SEMPNO' }])
    evaluatorInfo: User;
}
