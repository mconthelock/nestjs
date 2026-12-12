import {
    Column,
    Entity,
    JoinColumn,
    OneToOne,
    PrimaryColumn,
    PrimaryGeneratedColumn,
} from 'typeorm';

import { AMECUSERALL } from 'src/common/Entities/amec/views/AMECUSERALL.entity';

@Entity({ name: 'CONTRACT_MST_TYPE', schema: 'GPREPORT' })
export class CONTRACT_MST_TYPE {
    @PrimaryGeneratedColumn()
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

    @OneToOne(() => AMECUSERALL, (creator) => creator.SEMPNO)
    @JoinColumn({ name: 'CREATED_BY', referencedColumnName: 'SEMPNO' })
    creator: AMECUSERALL;
}
