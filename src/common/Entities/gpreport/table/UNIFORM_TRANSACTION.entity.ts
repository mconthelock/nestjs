import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';

import { UNIFORM } from './UNIFORM.entity';

@Entity({ name: 'UNIFORM_TRANSACTION', schema: 'GPREPORT' })
export class UNIFORM_TRANSACTION {
    @PrimaryGeneratedColumn()
    TRS_ID: string;

    @Column()
    TRS_TYPE: string;

    @Column()
    TRS_PRODUCT: string;

    @Column()
    TRS_QTY: string;

    @Column()
    TRS_USER: string;

    @Column()
    TRS_DATE: string;

    @Column()
    TRS_DETAIL: string;

    @Column()
    REMAINLOG: string;

    @Column()
    CATOWNER: string;

    @ManyToOne(() => UNIFORM, (c) => c.PROD_ID)
    @JoinColumn({ name: 'TRS_PRODUCT', referencedColumnName: 'PROD_ID' })
    product: UNIFORM;
}
