import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { ISDEV_REQUEST } from './ISDEV_REQUEST.entity';

@Entity({ name: 'ISDEV_MANHOURS', schema: 'WEBFORM', database: 'webform' })
export class ISDEV_MANHOURS {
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
    POSITION: string;

    @Column()
    COST: number;

    @Column()
    HOURS_PRESENT: number;

    @Column()
    HOURS_AFTER: number;

    @ManyToOne(() => ISDEV_REQUEST, (form) => form.manhours)
    @JoinColumn([
        { name: 'NFRMNO', referencedColumnName: 'NFRMNO' },
        { name: 'VORGNO', referencedColumnName: 'VORGNO' },
        { name: 'CYEAR', referencedColumnName: 'CYEAR' },
        { name: 'CYEAR2', referencedColumnName: 'CYEAR2' },
        { name: 'NRUNNO', referencedColumnName: 'NRUNNO' },
    ])
    request: ISDEV_REQUEST;
}
