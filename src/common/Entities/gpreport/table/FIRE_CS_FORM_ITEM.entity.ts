import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity({ name: 'FIRE_CS_FORM_ITEM', schema: 'GPREPORT' })
export class FireCsFormItem {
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
    ITEM_ID: number;

    @Column()
    ITEM_NAME: string;

    @Column()
    GROUP_CODE?: string;

    @Column()
    VALUE_TYPE: string;

    @Column()
    UNIT?: string;

    @Column()
    DISPLAY_ORDER: number;
}
