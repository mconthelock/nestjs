import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity({ name: 'FIRE_CS_FORM_RESULT', schema: 'GPREPORT' })
export class FireCsFormResult {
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

    @PrimaryColumn()
    ITEM_ID: number;

    @Column()
    TYPE_ID: number;

    @Column()
    VALUE_TYPE: string;

    @Column()
    VALUE_TEXT?: string;

    @Column()
    VALUE_NUMBER?: number;

    @Column()
    VALUE_DATE?: Date;

    @Column()
    REMARK?: string;
}
