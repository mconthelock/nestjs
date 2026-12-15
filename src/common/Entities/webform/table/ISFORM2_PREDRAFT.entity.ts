import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity({ name: 'ISFORM2_PREDRAFT', schema: 'WEBFORM', database: 'webform' })
export class ISFORM2_PREDRAFT {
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

    @Column({ nullable: true })
    SA_EMPNO: string;

    @Column({ nullable: true })
    SCOPE_IN: string;

    @Column({ nullable: true })
    SCOPE_OUT: string;

    @Column({ nullable: true })
    INPUT_SPEC: string;

    @Column({ nullable: true })
    PROCESS_SPEC: string;

    @Column({ nullable: true })
    OUTPUT_SPEC: string;

    @Column({ nullable: true })
    PERMISSION_SPEC: string;

    @Column({ nullable: true })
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
    CREATED_BY: string;

    @Column({ nullable: true })
    CREATED_AT: Date;

    @Column({ nullable: true })
    UPDATED_BY: string;

    @Column({ nullable: true })
    UPDATED_AT: Date;
}
