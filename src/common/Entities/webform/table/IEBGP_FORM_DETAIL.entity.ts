import {
    Column,
    CreateDateColumn,
    Entity,
    Index,
    JoinColumn,
    ManyToOne,
    OneToMany,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
} from 'typeorm';
import { numericTransformer } from 'src/common/utils/typeorm-transformers';
import { IEBGP_FORM } from './IEBGP_FORM.entity';
import { IEBGP_PAYMENT_PLAN } from './IEBGP_PAYMENT_PLAN.entity';

@Entity({ name: 'IEBGP_FORM_DETAIL', schema: 'WEBFORM', database: 'webform' })
@Index('IDX_IEBGP_DET_FORM', ['NFRMNO', 'VORGNO', 'CYEAR', 'CYEAR2', 'NRUNNO'])
@Index('IDX_IEBGP_DET_CAT_YM', ['CATEGORY_ID', 'TARGET_YEAR', 'FISCAL_MONTH'])
export class IEBGP_FORM_DETAIL {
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

    @Column({ name: 'CATEGORY_ID', type: 'int' })
    CATEGORY_ID: number;

    @Column({ name: 'TARGET_YEAR', type: 'int' })
    TARGET_YEAR: number;

    @Column({ name: 'FISCAL_MONTH', type: 'smallint', nullable: true })
    FISCAL_MONTH: number | null;

    @Column({
        name: 'BUDGET_AMOUNT_THB',
        type: 'decimal',
        precision: 18,
        scale: 2,
        default: 0,
        transformer: numericTransformer,
    })
    BUDGET_AMOUNT_THB: number;

    @Column({ name: 'PAYMENT_OFFSET_MONTHS', type: 'smallint', default: 0 })
    PAYMENT_OFFSET_MONTHS: number;

    @Column({
        name: 'REFERENCE_TOTAL_THB',
        type: 'decimal',
        precision: 18,
        scale: 2,
        nullable: true,
        transformer: numericTransformer,
    })
    REFERENCE_TOTAL_THB: number | null;

    @CreateDateColumn({ name: 'CREATED_AT', type: 'timestamp' })
    CREATED_AT: Date;

    @UpdateDateColumn({ name: 'UPDATED_AT', type: 'timestamp' })
    UPDATED_AT: Date;

    @ManyToOne(() => IEBGP_FORM, (form) => form.details, {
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

    @OneToMany(() => IEBGP_PAYMENT_PLAN, (pp) => pp.formDetail, {
        cascade: true,
    })
    paymentPlans?: IEBGP_PAYMENT_PLAN[];
}
