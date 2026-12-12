import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
@Entity({ name: 'CONTRACT_MST_ROLE', schema: 'GPREPORT' })
export class CONTRACT_MST_ROLE {
    @PrimaryGeneratedColumn()
    ROLE_ID: number;

    @Column()
    ROLE_NAME_TH: string;

    @Column()
    ROLE_NAME_EN: string;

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
