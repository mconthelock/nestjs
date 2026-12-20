import {
    Column,
    CreateDateColumn,
    Entity,
    Index,
    JoinColumn,
    ManyToOne,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
} from 'typeorm';
import {
    boolIntTransformer,
    numericTransformer,
} from 'src/common/utils/typeorm-transformers';
import { IEBGP_FORM } from './IEBGP_FORM.entity';
import { IEBGP_FORM_DETAIL } from './IEBGP_FORM_DETAIL.entity';

@Entity({ name: 'IEBGP_PAYMENT_PLAN', schema: 'WEBFORM', database: 'webform' })
@Index('IDX_IEBGP_PAY_FORM', ['NFRMNO', 'VORGNO', 'CYEAR', 'CYEAR2', 'NRUNNO'])
@Index('IDX_IEBGP_PAY_DET', ['FORM_DETAIL_ID'])
@Index('IDX_IEBGP_PAY_YM', ['PAYMENT_FISCAL_YEAR', 'PAYMENT_FISCAL_MONTH'])
export class IEBGP_PAYMENT_PLAN {
    @PrimaryGeneratedColumn({ name: 'ID' })
    ID: number;

    @Column({ name: 'NFRMNO', type: 'int' })
    NFRMNO: number;

    @Column({ name: 'VORGNO', type: 'varchar', length: 20 })
    VORGNO: string;

    @Column({ name: 'CYEAR', type: 'varchar', length: 4 })
    CYEAR: string;

    @Column({ name: 'CYEAR2', type: 'varchar', length: 4 })
    CYEAR2: string;

    @Column({ name: 'NRUNNO', type: 'int' })
    NRUNNO: number;

    @Column({ name: 'FORM_DETAIL_ID', type: 'int' })
    FORM_DETAIL_ID: number;

    @Column({ name: 'PAYMENT_FISCAL_YEAR', type: 'int' })
    PAYMENT_FISCAL_YEAR: number;

    @Column({ name: 'PAYMENT_FISCAL_MONTH', type: 'smallint' })
    PAYMENT_FISCAL_MONTH: number;

    @Column({
        name: 'PAYMENT_AMOUNT_THB',
        type: 'decimal',
        precision: 18,
        scale: 2,
        default: 0,
        transformer: numericTransformer,
    })
    PAYMENT_AMOUNT_THB: number;

    @Column({
        name: 'IS_MANUAL_OVERRIDE',
        type: 'smallint',
        default: 0,
        transformer: boolIntTransformer,
    })
    IS_MANUAL_OVERRIDE: boolean;

    @CreateDateColumn({ name: 'CREATED_AT', type: 'timestamp' })
    CREATED_AT: Date;

    @UpdateDateColumn({ name: 'UPDATED_AT', type: 'timestamp' })
    UPDATED_AT: Date;

    @ManyToOne(() => IEBGP_FORM, (form) => form.paymentPlans, {
        onDelete: 'CASCADE',
    })
    @JoinColumn([
        { name: 'NFRMNO', referencedColumnName: 'NFRMNO' },
        { name: 'VORGNO', referencedColumnName: 'VORGNO' },
        { name: 'CYEAR', referencedColumnName: 'CYEAR' },
        { name: 'CYEAR2', referencedColumnName: 'CYEAR2' },
        { name: 'NRUNNO', referencedColumnName: 'NRUNNO' },
    ])
    iebgpForm?: IEBGP_FORM;

    @ManyToOne(() => IEBGP_FORM_DETAIL, (detail) => detail.paymentPlans, {
        onDelete: 'CASCADE',
    })
    @JoinColumn([{ name: 'FORM_DETAIL_ID', referencedColumnName: 'ID' }])
    formDetail?: IEBGP_FORM_DETAIL;
}
