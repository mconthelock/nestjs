import {
    Column,
    Entity,
    JoinColumn,
    OneToOne,
    PrimaryColumn,
    PrimaryGeneratedColumn,
} from 'typeorm';

import { AMECUSERALL } from 'src/common/Entities/amec/views/AMECUSERALL.entity';

@Entity({ name: 'CONTRACT_MST_PARTY', schema: 'GPREPORT' })
export class CONTRACT_MST_PARTY {
    @PrimaryGeneratedColumn()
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

    @OneToOne(() => AMECUSERALL, (creator) => creator.SEMPNO)
    @JoinColumn({ name: 'CREATED_BY', referencedColumnName: 'SEMPNO' })
    creator: AMECUSERALL;
}
