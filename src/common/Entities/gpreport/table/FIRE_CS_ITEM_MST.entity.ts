import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity({ name: 'FIRE_CS_ITEM_MST', schema: 'GPREPORT' })
export class FireCsItemMst {
    @PrimaryColumn()
    ITEM_ID: number;

    @PrimaryColumn()
    TYPE_ID: number;

    @Column()
    ITEM_CODE: string;

    @Column()
    ITEM_NAME: string;

    @Column()
    GROUP_CODE?: string;

    @Column()
    VALUE_TYPE: string;

    @Column()
    DISPLAY_ORDER: number;

    @Column()
    STATUS: string;
}
