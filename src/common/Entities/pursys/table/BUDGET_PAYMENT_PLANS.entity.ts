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
import { BudgetLine } from './BUDGET_LINES.entity';

@Entity({ name: 'BUDGET_PAYMENT_PLANS', schema: 'PURSYS', database: 'pursys' })
@Index('IDX_BPAY_LINE', ['BUDGET_LINE_ID'])
@Index('IDX_BPAY_YM', ['PAYMENT_FISCAL_YEAR', 'PAYMENT_FISCAL_MONTH'])
export class BudgetPaymentPlan {
    @PrimaryGeneratedColumn({ name: 'ID' })
    ID: number;

    @Column({ name: 'BUDGET_LINE_ID', type: 'int' })
    BUDGET_LINE_ID: number;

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

    @ManyToOne(() => BudgetLine, (line) => line.paymentPlans, {
        onDelete: 'CASCADE',
    })
    @JoinColumn({ name: 'BUDGET_LINE_ID', referencedColumnName: 'ID' })
    budgetLine?: BudgetLine;
}
