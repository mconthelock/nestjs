import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { ISUAT_REQUEST } from './ISUAT_REQUEST.entity';

@Entity({ name: 'ISUAT_CHECKSHEET_RESULT', schema: 'WEBFORM', database: 'webform' })
export class ISUAT_CHECKSHEET_RESULT {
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
    SEQ: number;

    @PrimaryColumn()
    TESTER_EMPNO: string;

    @Column({ default: 'PENDING' })
    TEST_RESULT: string;

    @Column({ nullable: true })
    ACTUAL_RESULT: string;

    @Column({ nullable: true })
    REMARK: string;

    @Column({ nullable: true })
    TESTED_AT: Date;

    @ManyToOne(() => ISUAT_REQUEST)
    @JoinColumn([
        { name: 'NFRMNO', referencedColumnName: 'NFRMNO' },
        { name: 'VORGNO', referencedColumnName: 'VORGNO' },
        { name: 'CYEAR', referencedColumnName: 'CYEAR' },
        { name: 'CYEAR2', referencedColumnName: 'CYEAR2' },
        { name: 'NRUNNO', referencedColumnName: 'NRUNNO' },
    ])
    uat: ISUAT_REQUEST;
}
