import { Column, Entity, PrimaryColumn } from 'typeorm';
@Entity({ name: 'CONTRACT_MST_PARTY', schema: 'GPREPORT' })
export class CONTRACT_MST_PARTY {
    @Column()
    PARTY_ID: number;

    @Column()
    PARTY_NAME: string;

    @Column()
    TAX_ID: string;

    @Column()
    ADDRESS: string;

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
