import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { UNIFORM_GROUP } from './UNIFORM_GROUP.entity';

@Entity({ name: 'UNIFORM_CATEGORY', schema: 'GPREPORT' })
export class UNIFORM_CATEGORY {
    @PrimaryColumn()
    CATID: number;

    @Column()
    CATNAME: string;

    @Column()
    CATDESC: string;

    @Column()
    CATANNUAL: string;

    @Column()
    CATIMAGE: string;

    @Column()
    CATUNIT: string;

    @Column()
    CATMETER: string;

    @Column()
    CATSEQ: number;

    @Column()
    CATGROUP: string;

    @Column()
    CATOWNER: string;

    @Column()
    CATREMARK: string;

    @ManyToOne(() => UNIFORM_GROUP)
    @JoinColumn({ name: 'CATGROUP', referencedColumnName: 'GROUP_ID' })
    group: UNIFORM_GROUP;
}
