import { Column, Entity, PrimaryColumn } from 'typeorm';
@Entity({ name: 'CONTRACT_RUNNING', schema: 'GPREPORT' })
export class CONTRACT_RUNNING {
    @PrimaryColumn()
    DIV_PREFIX: string;

    @PrimaryColumn()
    RUN_YEAR: number;

    @Column()
    LAST_RUN_NO: number;

    @Column()
    UPDATED_AT: Date;
}
