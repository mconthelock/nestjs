import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity({ name: 'ITH', schema: 'AMECMFG' })
export class ITH {
    @PrimaryColumn({ name: 'TSEQ', type: 'number' })
    TSEQ: number;

    @Column({ name: 'TTYPE', type: 'varchar2', length: 10, nullable: true })
    TTYPE: string | null;

    @Column({ name: 'TPROD', type: 'varchar2', length: 50, nullable: true })
    TPROD: string | null;

    @Column({ name: 'TQTY', type: 'number', nullable: true })
    TQTY: number | null;

    @Column({ name: 'TTDTE', type: 'number', nullable: true })
    TTDTE: number | null;

    @Column({ name: 'TWHS', type: 'varchar2', length: 20, nullable: true })
    TWHS: string | null;

    @Column({ name: 'TLOCT', type: 'varchar2', length: 30, nullable: true })
    TLOCT: string | null;

    @Column({ name: 'TLOT', type: 'varchar2', length: 50, nullable: true })
    TLOT: string | null;

    @Column({ name: 'TREF', type: 'varchar2', length: 50, nullable: true })
    TREF: string | null;

    @Column({ name: 'TORD', type: 'varchar2', length: 50, nullable: true })
    TORD: string | null;

    @Column({ name: 'TCOM', type: 'varchar2', length: 100, nullable: true })
    TCOM: string | null;

    @Column({ name: 'TUSER', type: 'varchar2', length: 30, nullable: true })
    TUSER: string | null;

    @Column({ name: 'TUM', type: 'varchar2', length: 10, nullable: true })
    TUM: string | null;
}
