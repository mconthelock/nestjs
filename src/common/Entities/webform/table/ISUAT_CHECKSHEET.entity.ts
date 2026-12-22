import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { ISUAT_REQUEST } from './ISUAT_REQUEST.entity';

@Entity({ name: 'ISUAT_CHECKSHEET', schema: 'WEBFORM', database: 'webform' })
export class ISUAT_CHECKSHEET {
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

    @Column({ nullable: true })
    TOPIC_SEQ: number;

    @Column({ nullable: true })
    SUB_SEQ: number;

    @Column({ nullable: true })
    ITEM_NO: string;

    @Column({ nullable: true })
    MAIN_TOPIC: string;

    @Column()
    SCENARIO: string;

    @Column({ nullable: true })
    TEST_STEPS: string;

    @Column({ nullable: true })
    EXPECTED_RESULT: string;

    @Column({ nullable: true })
    ACTUAL_RESULT: string;

    @Column({ default: 'PENDING' })
    TEST_RESULT: string;

    @Column({ nullable: true })
    TESTED_BY: string;

    @Column({ nullable: true })
    TESTED_AT: Date;

    @Column({ nullable: true })
    REMARK: string;

    @ManyToOne(() => ISUAT_REQUEST, (uat) => uat.checksheets)
    @JoinColumn([
        { name: 'NFRMNO', referencedColumnName: 'NFRMNO' },
        { name: 'VORGNO', referencedColumnName: 'VORGNO' },
        { name: 'CYEAR', referencedColumnName: 'CYEAR' },
        { name: 'CYEAR2', referencedColumnName: 'CYEAR2' },
        { name: 'NRUNNO', referencedColumnName: 'NRUNNO' },
    ])
    uat: ISUAT_REQUEST;
}
