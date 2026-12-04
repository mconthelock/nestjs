import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity({ name: 'EMAILACK', schema: 'WEBFORM', database: 'webform' })
export class EMAILACK {
    @PrimaryColumn()
    NFRMNO: number;

    @PrimaryColumn()
    VORGNO: string;

    @PrimaryColumn()
    CYEAR: string;

    @PrimaryColumn()
    VEMPNO: string;

    @Column()
    VEMAIL: string;

    @Column()
    CSTNO: string;
}
