import { Column, Entity, JoinColumn, OneToOne, PrimaryColumn } from 'typeorm';
import { FORM } from './FORM.entity';

@Entity({ name: 'ISRLS_REQUEST', schema: 'WEBFORM', database: 'webform' })
export class ISRLS_REQUEST {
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
    RELEASE_TITLE: string;

    @Column()
    DEVELOPER: string;

    @Column()
    RELEASER: string;

    @Column()
    RELEASE_DATE: Date;

    @Column({ default: '1' })
    RELEASE_TYPE: string;

    @Column({ nullable: true })
    RELEASE_TYPE_NAME: string;

    @Column({ nullable: true })
    RELEASE_NOTES: string;

    @Column({ nullable: true })
    SPEC_REFS: string;

    @Column({ nullable: true })
    UAT_REFS: string;

    @Column({ nullable: true })
    ACTUAL_START_DATE: Date;

    @Column({ nullable: true })
    ACTUAL_FINISH_DATE: Date;

    @Column({ type: 'decimal', precision: 8, scale: 2, nullable: true })
    DEV_HOURS: number;

    @Column({ nullable: true })
    BEFORE_RELEASE: string;

    @Column({ nullable: true })
    AFTER_RELEASE: string;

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
}
