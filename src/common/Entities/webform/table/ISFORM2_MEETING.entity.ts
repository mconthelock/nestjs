import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity({ name: 'ISFORM2_MEETING', schema: 'WEBFORM', database: 'webform' })
export class ISFORM2_MEETING {
    @PrimaryColumn()
    REF_NFRMNO: number;

    @PrimaryColumn()
    REF_VORGNO: string;

    @PrimaryColumn()
    REF_CYEAR: string;

    @PrimaryColumn()
    REF_CYEAR2: string;

    @PrimaryColumn()
    REF_NRUNNO: number;

    @PrimaryColumn()
    MEETING_SEQ: number;

    @Column()
    MEETING_DATE: Date;

    @Column({ default: 'SPEC' })
    MEETING_TYPE: string;

    @Column({ nullable: true })
    ATTENDEES: string;

    @Column()
    SUMMARY: string;

    @Column({ nullable: true })
    FILE_NAME: string;

    @Column({ nullable: true })
    CREATED_BY: string;

    @Column({ nullable: true })
    CREATED_AT: Date;
}
