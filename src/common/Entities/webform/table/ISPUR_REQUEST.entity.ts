import { Column, Entity, JoinColumn, OneToOne, PrimaryColumn } from 'typeorm';
import { FORM } from './FORM.entity';

@Entity({ name: 'ISPUR_REQUEST', schema: 'WEBFORM', database: 'webform' })
export class ISPUR_REQUEST {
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

    @Column({ default: 35 })
    PROGRAM: number;

    @Column({ default: 1 })
    REQ_TYPE: number;

    @Column({ default: 1 })
    STATUS: number;

    @Column()
    TARGET_EMPNO: string;

    @Column({ nullable: true })
    CURRENT_GROUP_ID: number | null;

    @Column()
    GROUP_ID: number;

    @Column({ nullable: true })
    REASON: string | null;

    @Column({ nullable: true })
    REQ_ORG: string | null;

    @Column({ nullable: true })
    REQ_PIC: string | null;

    @Column({ nullable: true })
    REQ_DATE: Date | null;

    @Column({ nullable: true })
    PROVISIONED_BY: string | null;

    @Column({ nullable: true })
    PROVISIONED_AT: Date | null;

    @Column({ nullable: true })
    PROVISION_ACTION: string | null;

    @Column({ nullable: true })
    MAIL_SENT_AT: Date | null;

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
