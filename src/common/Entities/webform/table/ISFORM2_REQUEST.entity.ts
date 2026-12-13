import {
    Column,
    Entity,
    PrimaryColumn,
    JoinColumn,
    OneToOne,
    ManyToOne,
} from 'typeorm';
import { FORM } from './FORM.entity';
import { ISDEV_REQUEST } from './ISDEV_REQUEST.entity';
import { User } from 'src/common/Entities/amec/views/user.entity';

@Entity({ name: 'ISFORM2_REQUEST', schema: 'WEBFORM', database: 'webform' })
export class ISFORM2_REQUEST {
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

    @Column({ type: 'text', nullable: true })
    SCOPE_IN: string;

    @Column({ type: 'text', nullable: true })
    SCOPE_OUT: string;

    @Column({ type: 'text', nullable: true })
    INPUT_SPEC: string;

    @Column({ type: 'text', nullable: true })
    PROCESS_SPEC: string;

    @Column({ type: 'text', nullable: true })
    OUTPUT_SPEC: string;

    @Column({ type: 'text', nullable: true })
    PERMISSION_SPEC: string;

    @Column({ type: 'text', nullable: true })
    ACCEPTANCE_CRITERIA: string;

    @Column({ default: '0' })
    CHK_SCOPE: string;

    @Column({ default: '0' })
    CHK_MOCKUP: string;

    @Column({ default: '0' })
    CHK_LOGIC: string;

    @Column({ default: '0' })
    CHK_DATA_SOURCE: string;

    @Column({ default: '0' })
    CHK_ACCEPTANCE: string;

    @Column({ nullable: true })
    USER_SIGN_EMPNO: string;

    @Column({ nullable: true })
    USER_SIGN_AT: Date;

    @Column({ nullable: true })
    IS_SIGN_EMPNO: string;

    @Column({ nullable: true })
    IS_SIGN_AT: Date;

    @Column({ nullable: true })
    SPEC_CONFIRMED_DATE: Date;

    @Column({ nullable: true })
    APPROVER_EMPNO: string;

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

    @ManyToOne(() => User)
    @JoinColumn([{ name: 'USER_SIGN_EMPNO', referencedColumnName: 'SEMPNO' }])
    userSignerInfo: User;

    @ManyToOne(() => User)
    @JoinColumn([{ name: 'IS_SIGN_EMPNO', referencedColumnName: 'SEMPNO' }])
    isSignerInfo: User;
}
