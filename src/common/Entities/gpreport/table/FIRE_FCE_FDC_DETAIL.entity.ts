import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity({ schema: 'GPREPORT', name: 'FIRE_FCE_FDC_DETAIL' })
export class FireFceFdcDetail {
    @PrimaryColumn({ type: 'number', precision: 3, scale: 0 })
    NFRMNO: number;

    @PrimaryColumn({ type: 'varchar2', length: 6 })
    VORGNO: string;

    @PrimaryColumn({ type: 'char', length: 2 })
    CYEAR: string;

    @PrimaryColumn({ type: 'char', length: 4 })
    CYEAR2: string;

    @PrimaryColumn({ type: 'number', precision: 6, scale: 0 })
    NRUNNO: number;

    @PrimaryColumn({ type: 'number', precision: 6, scale: 0 })
    DID: number;

    @Column({ type: 'varchar2', length: 5, nullable: true })
    CHECKER?: string | null;

    @Column({ type: 'date' })
    CHECK_DATE: Date;

    @Column({ type: 'varchar2', length: 200 })
    LOCATION: string;

    @Column({ type: 'varchar2', length: 30, nullable: true })
    CLEAN_STATUS?: string | null;

    @Column({ type: 'varchar2', length: 30, nullable: true })
    CONNECTION_STATUS?: string | null;

    @Column({ type: 'varchar2', length: 30, nullable: true })
    GASKET_STATUS?: string | null;

    @Column({ type: 'varchar2', length: 30, nullable: true })
    CAP_STATUS?: string | null;

    @Column({ type: 'varchar2', length: 500, nullable: true })
    REMARK?: string | null;
}
