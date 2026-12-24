import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { ISDEV_REQUEST } from './ISDEV_REQUEST.entity';

@Entity({ name: 'ISDEV_BENEFIT', schema: 'WEBFORM', database: 'webform' })
export class ISDEV_BENEFIT {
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
    BENEFIT_TYPE: number;

    @Column({ type: 'decimal', scale: 2 })
    BENEFIT_CURRENT: number;

    @Column({ type: 'decimal', scale: 2 })
    BENEFIT_AFTER: number;

    @ManyToOne(() => ISDEV_REQUEST, (form) => form.benefits)
    @JoinColumn([
        { name: 'NFRMNO', referencedColumnName: 'NFRMNO' },
        { name: 'VORGNO', referencedColumnName: 'VORGNO' },
        { name: 'CYEAR', referencedColumnName: 'CYEAR' },
        { name: 'CYEAR2', referencedColumnName: 'CYEAR2' },
        { name: 'NRUNNO', referencedColumnName: 'NRUNNO' },
    ])
    request: ISDEV_REQUEST;
}
