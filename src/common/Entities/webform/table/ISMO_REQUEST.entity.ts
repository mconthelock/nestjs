import { Column, Entity, JoinColumn, OneToOne, PrimaryColumn } from 'typeorm';
import { FORM } from './FORM.entity';

@Entity({ name: 'ISMO_REQUEST', schema: 'WEBFORM', database: 'webform' })
export class ISMO_REQUEST {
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
    REQ_TYPE: number;

    @Column({ default: 1 })
    PRIORITY: number;

    @Column({ default: 1 })
    STATUS: number;

    @Column()
    TITLE: string;

    @Column({ nullable: true })
    DETAIL: string;

    @Column()
    COMPUTER_NAME: string;

    @Column({ nullable: true })
    COMPUTER_UID: string;

    @Column()
    LOCATION: string;

    @Column({ nullable: true })
    CONTACT_TEL: string;

    @Column({ nullable: true })
    EXPECTED_DATE: Date;

    @Column({ nullable: true })
    REQ_ORG: string;

    @Column({ nullable: true })
    REQ_PIC: string;

    @Column({ nullable: true })
    REQ_DATE: Date;

    // Software installation fields (used when REQ_TYPE = 3)
    @Column({ nullable: true })
    SW_NAME: string;

    @Column({ nullable: true })
    SW_VERSION: string;

    @Column({ nullable: true })
    SW_REASON: string;

    // Support assignment & plan fields (set at step CEXTDATA = 01)
    @Column({ nullable: true })
    SUPPORT_PIC: string;

    @Column({ nullable: true })
    PLAN_START_DATE: Date;

    @Column({ nullable: true })
    PLAN_END_DATE: Date;

    // Support resolution fields (updated by Support team on Show page)
    @Column({ nullable: true })
    SUPPORT_STATUS: number;

    @Column({ nullable: true })
    ROOT_CAUSE: string;

    @Column({ nullable: true })
    ACTION_TAKEN: string;

    @Column({ nullable: true })
    ACTUAL_START_DATE: Date;

    @Column({ nullable: true })
    ACTUAL_END_DATE: Date;

    @Column({ type: 'decimal', precision: 7, scale: 2, nullable: true })
    PLAN_HOURS: number;

    @Column({ type: 'decimal', precision: 7, scale: 2, nullable: true })
    ACTUAL_HOURS: number;

    @Column({ nullable: true })
    SUPPORT_UPDATED_BY: string;

    @Column({ nullable: true })
    SUPPORT_UPDATED_AT: Date;

    @OneToOne(() => FORM)
    @JoinColumn([
        { name: 'NFRMNO', referencedColumnName: 'NFRMNO' },
        { name: 'VORGNO', referencedColumnName: 'VORGNO' },
        { name: 'CYEAR', referencedColumnName: 'CYEAR' },
        { name: 'CYEAR2', referencedColumnName: 'CYEAR2' },
        { name: 'NRUNNO', referencedColumnName: 'NRUNNO' },
    ])
    form: FORM;
}
