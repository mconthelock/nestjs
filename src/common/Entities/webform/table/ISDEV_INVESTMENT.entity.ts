import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { ISDEV_REQUEST } from './ISDEV_REQUEST.entity';

@Entity({ name: 'ISDEV_INVESTMENT', schema: 'WEBFORM', database: 'webform' })
export class ISDEV_INVESTMENT {
    @PrimaryColumn()
    NFRMNO: number;

    @PrimaryColumn()
    VORGNO: string;

    @PrimaryColumn()
    CYEAR: string;

    @PrimaryColumn()
    CYEAR2: string;

    @PrimaryColumn()
    NRUNNO: number;

    @PrimaryColumn()
    DEVICE: number;

    @Column()
    QTY: number;

    @Column()
    PRICE: number;

    @ManyToOne(() => ISDEV_REQUEST, (form) => form.investments)
    @JoinColumn([
        { name: 'NFRMNO', referencedColumnName: 'NFRMNO' },
        { name: 'VORGNO', referencedColumnName: 'VORGNO' },
        { name: 'CYEAR', referencedColumnName: 'CYEAR' },
        { name: 'CYEAR2', referencedColumnName: 'CYEAR2' },
        { name: 'NRUNNO', referencedColumnName: 'NRUNNO' },
    ])
    request: ISDEV_REQUEST;
}
