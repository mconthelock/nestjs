import { Column, Entity, JoinColumn, OneToOne, PrimaryColumn } from 'typeorm';
import { FORM } from 'src/common/Entities/webform/table/FORM.entity';

@Entity({ name: 'GPUNA_FORM', schema: 'WEBFORM' })
export class GPUNA_FORM {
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

    @Column({ type: 'number', nullable: false })
    REPORT_YEAR: number;

    @Column({ type: 'number', nullable: false })
    REPORT_MONTH: number;

    @Column({ type: 'date', nullable: true })
    PERIOD_START: Date | null;

    @Column({ type: 'date', nullable: true })
    PERIOD_END: Date | null;

    @Column({ type: 'clob', nullable: true })
    REPORT_DATA: string | null;

    @Column({ type: 'date', nullable: true })
    CREATE_DATE: Date | null;

    @Column({ nullable: true })
    CREATE_BY: string | null;

    @Column({ type: 'date', nullable: true })
    UPDATE_DATE: Date | null;

    @Column({ nullable: true })
    UPDATE_BY: string | null;

    @OneToOne(() => FORM)
    @JoinColumn([
        { name: 'NFRMNO', referencedColumnName: 'NFRMNO' },
        { name: 'VORGNO', referencedColumnName: 'VORGNO' },
        { name: 'CYEAR', referencedColumnName: 'CYEAR' },
        { name: 'CYEAR2', referencedColumnName: 'CYEAR2' },
        { name: 'NRUNNO', referencedColumnName: 'NRUNNO' },
    ])
    form: FORM;
}
