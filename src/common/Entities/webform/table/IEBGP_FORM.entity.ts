import {
    Column,
    CreateDateColumn,
    Entity,
    Index,
    JoinColumn,
    OneToMany,
    OneToOne,
    PrimaryColumn,
    UpdateDateColumn,
} from 'typeorm';
import { BudgetCycleType } from 'src/common/Entities/pursys/table/BUDGET_CYCLES.entity';
import { FORM } from './FORM.entity';
import { IEBGP_FORM_DETAIL } from './IEBGP_FORM_DETAIL.entity';
import { IEBGP_PAYMENT_PLAN } from './IEBGP_PAYMENT_PLAN.entity';

export enum IeBgpFormStatus {
    DRAFT = 'DRAFT',
    IN_REVIEW = 'IN_REVIEW',
    APPROVED = 'APPROVED',
    REJECTED = 'REJECTED',
}

@Entity({ name: 'IEBGP_FORM', schema: 'WEBFORM', database: 'webform' })
@Index('IDX_IEBGP_FY_CYCLE_CC', ['FISCAL_YEAR', 'CYCLE_TYPE', 'COST_CENTER_ID'])
@Index('IDX_IEBGP_STATUS', ['STATUS'])
export class IEBGP_FORM {
    @PrimaryColumn({ name: 'NFRMNO', type: 'int' })
    NFRMNO: number;

    @PrimaryColumn({ name: 'VORGNO', type: 'varchar', length: 20 })
    VORGNO: string;

    @PrimaryColumn({ name: 'CYEAR', type: 'varchar', length: 4 })
    CYEAR: string;

    @PrimaryColumn({ name: 'CYEAR2', type: 'varchar', length: 4 })
    CYEAR2: string;

    @PrimaryColumn({ name: 'NRUNNO', type: 'int' })
    NRUNNO: number;

    @Column({ name: 'CYCLE_ID', type: 'int' })
    CYCLE_ID: number;

    @Column({ name: 'FISCAL_YEAR', type: 'int' })
    FISCAL_YEAR: number;

    @Column({ name: 'CYCLE_TYPE', type: 'varchar', length: 10 })
    CYCLE_TYPE: BudgetCycleType;

    @Column({ name: 'DIV_ID', type: 'varchar', length: 30, nullable: true })
    DIV_ID: string | null;

    @Column({ name: 'DEPT_ID', type: 'varchar', length: 30, nullable: true })
    DEPT_ID: string | null;

    @Column({ name: 'COST_CENTER_ID', type: 'varchar', length: 30 })
    COST_CENTER_ID: string;

    @Column({
        name: 'STATUS',
        type: 'varchar',
        length: 20,
        default: IeBgpFormStatus.DRAFT,
    })
    STATUS: IeBgpFormStatus;

    @Column({ name: 'REMARK', type: 'varchar', length: 1000, nullable: true })
    REMARK: string | null;

    @Column({ name: 'SUBMITTED_BY', type: 'varchar', length: 20, nullable: true })
    SUBMITTED_BY: string | null;

    @Column({ name: 'SUBMITTED_AT', type: 'timestamp', nullable: true })
    SUBMITTED_AT: Date | null;

    @Column({ name: 'APPROVED_AT', type: 'timestamp', nullable: true })
    APPROVED_AT: Date | null;

    @CreateDateColumn({ name: 'CREATED_AT', type: 'timestamp' })
    CREATED_AT: Date;

    @UpdateDateColumn({ name: 'UPDATED_AT', type: 'timestamp' })
    UPDATED_AT: Date;

    @OneToOne(() => FORM)
    @JoinColumn([
        { name: 'NFRMNO', referencedColumnName: 'NFRMNO' },
        { name: 'VORGNO', referencedColumnName: 'VORGNO' },
        { name: 'CYEAR', referencedColumnName: 'CYEAR' },
        { name: 'CYEAR2', referencedColumnName: 'CYEAR2' },
        { name: 'NRUNNO', referencedColumnName: 'NRUNNO' },
    ])
    form?: FORM;

    @OneToMany(() => IEBGP_FORM_DETAIL, (detail) => detail.iebgpForm, {
        cascade: true,
    })
    details?: IEBGP_FORM_DETAIL[];

    @OneToMany(() => IEBGP_PAYMENT_PLAN, (pp) => pp.iebgpForm)
    paymentPlans?: IEBGP_PAYMENT_PLAN[];
}
