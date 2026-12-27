import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { ISFORM4_REQUEST } from './ISFORM4_REQUEST.entity';

@Entity({ name: 'ISFORM4_ACTUAL_BENEFIT', schema: 'WEBFORM', database: 'webform' })
export class ISFORM4_ACTUAL_BENEFIT {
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

    @Column({ type: 'decimal', precision: 14, scale: 2, default: 0 })
    EST_BENEFIT_KBAHT: number;

    @Column({ type: 'decimal', precision: 14, scale: 2, default: 0 })
    ACTUAL_BENEFIT_KBAHT: number;

    @Column({ nullable: true })
    REMARK: string | null;

    @ManyToOne(() => ISFORM4_REQUEST, (req) => req.actualBenefits)
    @JoinColumn([
        { name: 'NFRMNO', referencedColumnName: 'NFRMNO' },
        { name: 'VORGNO', referencedColumnName: 'VORGNO' },
        { name: 'CYEAR', referencedColumnName: 'CYEAR' },
        { name: 'CYEAR2', referencedColumnName: 'CYEAR2' },
        { name: 'NRUNNO', referencedColumnName: 'NRUNNO' },
    ])
    request: ISFORM4_REQUEST;
}
