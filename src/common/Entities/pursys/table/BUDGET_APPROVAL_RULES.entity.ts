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
import { BudgetCategory } from './BUDGET_CATEGORIES.entity';
import { BudgetMainType } from './BUDGET_MAIN_TYPES.entity';

export enum BudgetApproverType {
    ORG_POS = 'ORG_POS',
    EMPNO = 'EMPNO',
}

@Entity({
    name: 'BUDGET_APPROVAL_RULES',
    schema: 'PURSYS',
    database: 'pursys',
})
@Index('IDX_BAPV_RULE_CAT', ['BUDGET_CATEGORY_ID', 'IS_ACTIVE'])
@Index('IDX_BAPV_RULE_MAIN_TYPE', ['MAIN_TYPE_CODE', 'IS_ACTIVE'])
export class BudgetApprovalRule {
    @PrimaryGeneratedColumn({ name: 'ID' })
    ID: number;

    @Column({ name: 'BUDGET_CATEGORY_ID', type: 'int', nullable: true })
    BUDGET_CATEGORY_ID: number | null;

    @Column({ name: 'MAIN_TYPE_CODE', type: 'varchar', length: 2, nullable: true })
    MAIN_TYPE_CODE: string | null;

    @Column({ name: 'STEP_ORDER', type: 'int', default: 1 })
    STEP_ORDER: number;

    @Column({
        name: 'MIN_AMOUNT_THB',
        type: 'decimal',
        precision: 18,
        scale: 2,
        default: 0,
        transformer: numericTransformer,
    })
    MIN_AMOUNT_THB: number;

    @Column({
        name: 'MAX_AMOUNT_THB',
        type: 'decimal',
        precision: 18,
        scale: 2,
        nullable: true,
        transformer: numericTransformer,
    })
    MAX_AMOUNT_THB: number | null;

    @Column({
        name: 'APPROVER_TYPE',
        type: 'varchar',
        length: 15,
        default: BudgetApproverType.ORG_POS,
    })
    APPROVER_TYPE: BudgetApproverType;

    @Column({
        name: 'APPROVER_ORG_ID',
        type: 'varchar',
        length: 30,
        nullable: true,
    })
    APPROVER_ORG_ID: string | null;

    @Column({
        name: 'APPROVER_POS_NO',
        type: 'varchar',
        length: 20,
        nullable: true,
    })
    APPROVER_POS_NO: string | null;

    @Column({
        name: 'APPROVER_EMPNO',
        type: 'varchar',
        length: 20,
        nullable: true,
    })
    APPROVER_EMPNO: string | null;

    @Column({
        name: 'ROLE_LABEL',
        type: 'varchar',
        length: 100,
        nullable: true,
    })
    ROLE_LABEL: string | null;

    @Column({
        name: 'IS_ACTIVE',
        type: 'smallint',
        default: 1,
        transformer: boolIntTransformer,
    })
    IS_ACTIVE: boolean;

    @Column({ name: 'CREATED_BY', type: 'varchar', length: 20, nullable: true })
    CREATED_BY: string | null;

    @Column({ name: 'UPDATED_BY', type: 'varchar', length: 20, nullable: true })
    UPDATED_BY: string | null;

    @CreateDateColumn({ name: 'CREATED_AT', type: 'timestamp' })
    CREATED_AT: Date;

    @UpdateDateColumn({ name: 'UPDATED_AT', type: 'timestamp' })
    UPDATED_AT: Date;

    @ManyToOne(() => BudgetCategory, { nullable: true, onDelete: 'CASCADE' })
    @JoinColumn({ name: 'BUDGET_CATEGORY_ID', referencedColumnName: 'ID' })
    budgetCategory?: BudgetCategory | null;

    @ManyToOne(() => BudgetMainType, { nullable: true })
    @JoinColumn({ name: 'MAIN_TYPE_CODE', referencedColumnName: 'CODE' })
    budgetMainType?: BudgetMainType | null;
}
