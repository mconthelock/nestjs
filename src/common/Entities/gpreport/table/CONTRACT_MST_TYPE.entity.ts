import { Column, Entity, PrimaryColumn } from 'typeorm';
@Entity({ name: 'CONTRACT_MST_TYPE', schema: 'GPREPORT' })
export class CONTRACT_MST_TYPE {
    @Column()
    TYPE_ID: number;

    @Column()
    TYPE_NAME_TH: string;

    @Column()
    TYPE_NAME_EN: string;

    @Column()
    SORT_ORDER: number;

    @Column()
    IS_ACTIVE: string;

    @Column()
    CREATED_BY: string;

    @Column()
    CREATED_AT: Date;

    @Column()
    UPDATED_BY: string;

    @Column()
    UPDATED_AT: Date;
}
