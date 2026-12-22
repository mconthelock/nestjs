import { Column, Entity, JoinColumn, OneToMany, OneToOne, PrimaryColumn } from 'typeorm';
import { FORM } from './FORM.entity';
import { ISUAT_TESTER } from './ISUAT_TESTER.entity';
import { ISUAT_CHECKSHEET } from './ISUAT_CHECKSHEET.entity';

@Entity({ name: 'ISUAT_REQUEST', schema: 'WEBFORM', database: 'webform' })
export class ISUAT_REQUEST {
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
    DEV_PIC: string;

    @Column({ nullable: true })
    DEV_SEQ: number;

    @Column({ nullable: true })
    F3_NFRMNO: number;

    @Column({ nullable: true })
    F3_VORGNO: string;

    @Column({ nullable: true })
    F3_CYEAR: string;

    @Column({ nullable: true })
    F3_CYEAR2: string;

    @Column({ nullable: true })
    F3_NRUNNO: number;

    @Column()
    UAT_TITLE: string;

    @Column({ nullable: true })
    TEST_ENV: string;

    @Column({ nullable: true })
    UAT_START_DATE: Date;

    @Column({ nullable: true })
    UAT_END_DATE: Date;

    @Column({ nullable: true })
    SPEC_REFS: string;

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

    @OneToMany(() => ISUAT_TESTER, (tester) => tester.uat)
    testers: ISUAT_TESTER[];

    @OneToMany(() => ISUAT_CHECKSHEET, (item) => item.uat)
    checksheets: ISUAT_CHECKSHEET[];
}
