import {
    Column,
    CreateDateColumn,
    Entity,
    Index,
    JoinColumn,
    ManyToOne,
    PrimaryGeneratedColumn,
} from 'typeorm';
import {
    boolIntTransformer,
    numericTransformer,
} from 'src/common/utils/typeorm-transformers';
import { BudgetLine } from './BUDGET_LINES.entity';

export enum BudgetRefDocType {
    PR = 'PR',
    PO = 'PO',
    GR = 'GR',
    INV = 'INV',
}

export enum BudgetTxType {
    COMMITMENT = 'COMMITMENT',
    ACTUAL = 'ACTUAL',
}

@Entity({ name: 'BUDGET_TRANSACTIONS', schema: 'PURSYS', database: 'pursys' })
@Index('IDX_BTX_LINE_TYPE', ['BUDGET_LINE_ID', 'TX_TYPE'])
@Index('IDX_BTX_REF_DOC', ['REF_DOC_TYPE', 'REF_DOC_NO'])
@Index('IDX_BTX_CONSUMER_CC', ['CONSUMER_COST_CENTER_ID'])
export class BudgetTransaction {
    @PrimaryGeneratedColumn({ name: 'ID' })
    ID: number;

    @Column({ name: 'BUDGET_LINE_ID', type: 'int' })
    BUDGET_LINE_ID: number;

    @Column({ name: 'REF_DOC_TYPE', type: 'varchar', length: 10 })
    REF_DOC_TYPE: BudgetRefDocType;

    @Column({ name: 'REF_DOC_NO', type: 'varchar', length: 50 })
    REF_DOC_NO: string;

    @Column({ name: 'REF_LINE_NO', type: 'int', nullable: true })
    REF_LINE_NO: number | null;

    @Column({ name: 'TX_TYPE', type: 'varchar', length: 15 })
    TX_TYPE: BudgetTxType;

    @Column({
        name: 'AMOUNT_THB',
        type: 'decimal',
        precision: 18,
        scale: 2,
        transformer: numericTransformer,
    })
    AMOUNT_THB: number;

    @Column({
        name: 'ORIG_CURRENCY',
        type: 'varchar',
        length: 10,
        default: 'THB',
    })
    ORIG_CURRENCY: string;

    @Column({
        name: 'ORIG_AMOUNT',
        type: 'decimal',
        precision: 18,
        scale: 2,
        default: 0,
        transformer: numericTransformer,
    })
    ORIG_AMOUNT: number;

    @Column({
        name: 'EXCHANGE_RATE',
        type: 'decimal',
        precision: 18,
        scale: 6,
        default: 1,
        transformer: numericTransformer,
    })
    EXCHANGE_RATE: number;

    @Column({
        name: 'CONSUMER_DIV_ID',
        type: 'varchar',
        length: 30,
        nullable: true,
    })
    CONSUMER_DIV_ID: string | null;

    @Column({
        name: 'CONSUMER_DEPT_ID',
        type: 'varchar',
        length: 30,
        nullable: true,
    })
    CONSUMER_DEPT_ID: string | null;

    @Column({ name: 'CONSUMER_COST_CENTER_ID', type: 'varchar', length: 30 })
    CONSUMER_COST_CENTER_ID: string;

    @Column({
        name: 'IS_OVER_BUDGET_WARN',
        type: 'smallint',
        default: 0,
        transformer: boolIntTransformer,
    })
    IS_OVER_BUDGET_WARN: boolean;

    @Column({ name: 'TX_DATE', type: 'date' })
    TX_DATE: string;

    @Column({ name: 'CREATED_BY', type: 'varchar', length: 20, nullable: true })
    CREATED_BY: string | null;

    @CreateDateColumn({ name: 'CREATED_AT', type: 'timestamp' })
    CREATED_AT: Date;

    @ManyToOne(() => BudgetLine, (line) => line.transactions)
    @JoinColumn({ name: 'BUDGET_LINE_ID', referencedColumnName: 'ID' })
    budgetLine?: BudgetLine;
}
