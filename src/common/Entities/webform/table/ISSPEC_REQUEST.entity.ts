import { Column, Entity, JoinColumn, ManyToOne, OneToOne, PrimaryColumn } from 'typeorm';
import { FORM } from './FORM.entity';
import { ISDEV_REQUEST } from './ISDEV_REQUEST.entity';

@Entity({ name: 'ISSPEC_REQUEST', schema: 'WEBFORM', database: 'webform' })
export class ISSPEC_REQUEST {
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

    @Column({ nullable: true })
    REVIEWER: string;

    @Column()
    SPEC_TITLE: string;

    @Column({ default: '1' })
    DEV_TYPE: string;

    @Column({ nullable: true })
    DIV_CODE: string;

    @Column({ nullable: true })
    PROGRAM_ID: string;

    @Column({ nullable: true })
    PROGRAM_NAME: string;

    @Column({ nullable: true })
    MODULE_ID: string;

    @Column({ nullable: true })
    MODULE_NAME: string;

    @Column({ nullable: true })
    MODULE_REV: string;

    @Column({ nullable: true })
    REV_MESSAGE: string;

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
}
