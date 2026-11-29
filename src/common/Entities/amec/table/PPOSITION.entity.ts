import { Column, Entity, JoinColumn, OneToOne, PrimaryColumn } from 'typeorm';
@Entity({ name: 'PPOSITION', schema: 'AMEC', database: 'amec' })
export class PPOSITION {
    @PrimaryColumn()
    SPOSCODE: string;

    @Column()
    SPOSITION: string;

    @Column()
    SPOSNAME: string;

    @Column()
    SSTARTLEVEL: string;
}
