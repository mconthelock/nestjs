import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity({ schema: 'GPREPORT', name: 'FIRE_FCE_FORM_HEAD' })
export class FireFceFormHead {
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

    @Column({ type: 'number' })
    TYPE_ID: number;

    @Column({ type: 'varchar2', length: 2 })
    FMONTH: string;
}
