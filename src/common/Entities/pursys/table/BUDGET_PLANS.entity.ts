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
import { boolIntTransformer } from 'src/common/utils/typeorm-transformers';
import { BudgetCycle, BudgetCycleType } from './BUDGET_CYCLES.entity';
import { BudgetLine } from './BUDGET_LINES.entity';

@Entity({ name: 'BUDGET_PLANS', schema: 'PURSYS', database: 'pursys' })
@Index('IDX_BPLAN_CYCLE_CC', ['CYCLE_ID', 'COST_CENTER_ID'])
@Index('IDX_BPLAN_FY_CYCLE', ['FISCAL_YEAR', 'CYCLE_TYPE', 'COST_CENTER_ID'])
@Index('IDX_BPLAN_SRC_FORM', [
    'SRC_NFRMNO',
    'SRC_VORGNO',
    'SRC_CYEAR',
    'SRC_CYEAR2',
    'SRC_NRUNNO',
])
export class BudgetPlan {
    @PrimaryGeneratedColumn({ name: 'ID' })
    ID: number;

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

    @Column({ name: 'VERSION_NO', type: 'int', default: 1 })
    VERSION_NO: number;

    @Column({
        name: 'IS_SNAPSHOT',
        type: 'smallint',
        default: 1,
        transformer: boolIntTransformer,
    })
    IS_SNAPSHOT: boolean;

    @Column({ name: 'SRC_NFRMNO', type: 'int', nullable: true })
    SRC_NFRMNO: number | null;

    @Column({ name: 'SRC_VORGNO', type: 'varchar', length: 20, nullable: true })
    SRC_VORGNO: string | null;

    @Column({ name: 'SRC_CYEAR', type: 'varchar', length: 4, nullable: true })
    SRC_CYEAR: string | null;

    @Column({ name: 'SRC_CYEAR2', type: 'varchar', length: 4, nullable: true })
    SRC_CYEAR2: string | null;

    @Column({ name: 'SRC_NRUNNO', type: 'int', nullable: true })
    SRC_NRUNNO: number | null;

    @Column({ name: 'APPROVED_BY', type: 'varchar', length: 20, nullable: true })
    APPROVED_BY: string | null;

    @Column({ name: 'APPROVED_AT', type: 'timestamp', nullable: true })
    APPROVED_AT: Date | null;

    @CreateDateColumn({ name: 'CREATED_AT', type: 'timestamp' })
    CREATED_AT: Date;

    @UpdateDateColumn({ name: 'UPDATED_AT', type: 'timestamp' })
    UPDATED_AT: Date;

    @ManyToOne(() => BudgetCycle, (cycle) => cycle.plans)
    @JoinColumn({ name: 'CYCLE_ID', referencedColumnName: 'ID' })
    cycle?: BudgetCycle;

    @OneToMany(() => BudgetLine, (line) => line.plan, { cascade: true })
    lines?: BudgetLine[];
}
