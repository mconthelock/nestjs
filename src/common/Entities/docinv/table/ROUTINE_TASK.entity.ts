import {
    Column,
    CreateDateColumn,
    Entity,
    OneToMany,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
} from 'typeorm';
import { ROUTINE_LOG } from './ROUTINE_LOG.entity';

export type RoutineFrequency = 'DAILY' | 'WEEKLY' | 'MONTHLY';

@Entity({ name: 'ROUTINE_TASK', schema: 'DOCINV', database: 'docinv' })
export class ROUTINE_TASK {
    @PrimaryGeneratedColumn()
    ROUTINE_ID: number;

    @Column()
    ROUTINE_CODE: string;

    @Column()
    TITLE: string;

    @Column({ nullable: true })
    DESCRIPTION: string;

    @Column({ default: 'DAILY_OPS' })
    CATEGORY: string;

    @Column({ nullable: true })
    SEC_CODE: string;

    @Column({ default: 'DAILY' })
    FREQUENCY: RoutineFrequency;

    @Column({ nullable: true })
    SCHEDULE_DAYS: string;

    @Column({ type: 'decimal', precision: 8, scale: 2, default: 0.5 })
    STD_HOURS: number;

    @Column({ nullable: true })
    PRIMARY_EMPNO: string;

    @Column({ nullable: true })
    PRIMARY_NAME: string;

    @Column({ nullable: true })
    BACKUP_EMPNO: string;

    @Column({ nullable: true })
    BACKUP_NAME: string;

    @Column({ type: 'date', nullable: true })
    EFFECTIVE_FROM: Date;

    @Column({ type: 'date', nullable: true })
    EFFECTIVE_TO: Date;

    @Column({ type: 'number', default: 1 })
    IS_ACTIVE: number;

    @Column({ default: 'SYSTEM' })
    CREATED_BY: string;

    @CreateDateColumn({ name: 'CREATED_AT', default: () => 'CURRENT_TIMESTAMP' })
    CREATED_AT: Date;

    @Column({ default: 'SYSTEM' })
    UPDATED_BY: string;

    @UpdateDateColumn({ name: 'UPDATED_AT', default: () => 'CURRENT_TIMESTAMP' })
    UPDATED_AT: Date;

    @OneToMany(() => ROUTINE_LOG, (log) => log.task)
    logs: ROUTINE_LOG[];
}
