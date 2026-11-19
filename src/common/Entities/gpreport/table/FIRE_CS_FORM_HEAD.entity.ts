import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity({ name: 'FIRE_CS_FORM_HEAD', schema: 'GPREPORT' })
export class FireCsFormHead {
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
    TYPE_ID: number;

    @Column()
    FMONTH: string;

    @Column()
    FYEAR: string;

    @Column()
    SCOPE_CODE?: string;
}
