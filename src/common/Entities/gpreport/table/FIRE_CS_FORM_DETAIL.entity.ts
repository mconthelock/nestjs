import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity({ name: 'FIRE_CS_FORM_DETAIL', schema: 'GPREPORT' })
export class FireCsFormDetail {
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
    DID: number;

    @Column()
    INSPECTOR_CODE?: string;

    @Column()
    INSPECTOR_NAME?: string;

    @Column()
    INSPECTED_AT: Date;

    @Column()
    ROLE_CODE: string;

    @Column({ type: 'varchar2', length: 30, nullable: true })
    INSPECTION_FREQUENCY?: string | null;
}
