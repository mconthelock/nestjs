import {
    Column,
    CreateDateColumn,
    Entity,
    OneToMany,
    PrimaryGeneratedColumn,
    Unique,
    UpdateDateColumn,
} from 'typeorm';
import { BudgetPlan } from './BUDGET_PLANS.entity';

export enum BudgetCycleType {
    OB = 'OB',
    MYR = 'MYR',
    FYR = 'FYR',
}

export enum BudgetCycleStatus {
    OPEN = 'OPEN',
    CLOSED = 'CLOSED',
}

@Entity({ name: 'BUDGET_CYCLES', schema: 'PURSYS', database: 'pursys' })
@Unique('UK_BUDGET_CYCLES_FY_TYPE', ['FISCAL_YEAR', 'CYCLE_TYPE'])
export class BudgetCycle {
    @PrimaryGeneratedColumn({ name: 'ID' })
    ID: number;

    @Column({ name: 'FISCAL_YEAR', type: 'int' })
    FISCAL_YEAR: number;

    @Column({ name: 'CYCLE_TYPE', type: 'varchar', length: 10 })
    CYCLE_TYPE: BudgetCycleType;

    @Column({
        name: 'STATUS',
        type: 'varchar',
        length: 15,
        default: BudgetCycleStatus.OPEN,
    })
    STATUS: BudgetCycleStatus;

    @Column({ name: 'LOCKED_UNTIL_MONTH', type: 'smallint', default: 0 })
    LOCKED_UNTIL_MONTH: number;

    @Column({ name: 'CREATED_BY', type: 'varchar', length: 20, nullable: true })
    CREATED_BY: string | null;

    @CreateDateColumn({ name: 'CREATED_AT', type: 'timestamp' })
    CREATED_AT: Date;

    @UpdateDateColumn({ name: 'UPDATED_AT', type: 'timestamp' })
    UPDATED_AT: Date;

    @OneToMany(() => BudgetPlan, (plan) => plan.cycle)
    plans?: BudgetPlan[];
}
