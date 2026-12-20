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
import { BudgetPlan } from './BUDGET_PLANS.entity';
import { BudgetCategory } from './BUDGET_CATEGORIES.entity';
import { BudgetPaymentPlan } from './BUDGET_PAYMENT_PLANS.entity';
import { BudgetTransaction } from './BUDGET_TRANSACTIONS.entity';

@Entity({ name: 'BUDGET_LINES', schema: 'PURSYS', database: 'pursys' })
@Index('IDX_BLINE_PLAN_CAT', ['PLAN_ID', 'CATEGORY_ID'])
@Index('IDX_BLINE_TARGET_YM', ['TARGET_YEAR', 'FISCAL_MONTH'])
export class BudgetLine {
    @PrimaryGeneratedColumn({ name: 'ID' })
    ID: number;

    @Column({ name: 'PLAN_ID', type: 'int' })
    PLAN_ID: number;

    @Column({ name: 'CATEGORY_ID', type: 'int' })
    CATEGORY_ID: number;

    @Column({ name: 'TARGET_YEAR', type: 'int' })
    TARGET_YEAR: number;

    @Column({ name: 'FISCAL_MONTH', type: 'smallint', nullable: true })
    FISCAL_MONTH: number | null;

    @Column({
        name: 'AMOUNT_THB',
        type: 'decimal',
        precision: 18,
        scale: 2,
        default: 0,
        transformer: numericTransformer,
    })
    AMOUNT_THB: number;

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

    @ManyToOne(() => BudgetPlan, (plan) => plan.lines, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'PLAN_ID', referencedColumnName: 'ID' })
    plan?: BudgetPlan;

    @ManyToOne(() => BudgetCategory, (category) => category.budgetLines)
    @JoinColumn({ name: 'CATEGORY_ID', referencedColumnName: 'ID' })
    category?: BudgetCategory;

    @OneToMany(() => BudgetPaymentPlan, (paymentPlan) => paymentPlan.budgetLine, {
        cascade: true,
    })
    paymentPlans?: BudgetPaymentPlan[];

    @OneToMany(() => BudgetTransaction, (tx) => tx.budgetLine)
    transactions?: BudgetTransaction[];
}
