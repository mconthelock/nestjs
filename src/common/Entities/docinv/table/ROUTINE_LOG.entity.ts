import {
    Column,
    CreateDateColumn,
    Entity,
    JoinColumn,
    ManyToOne,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
} from 'typeorm';
import { ROUTINE_TASK } from './ROUTINE_TASK.entity';

export type RoutineLogStatus = 'DONE' | 'ISSUE' | 'SKIPPED';

@Entity({ name: 'ROUTINE_LOG', schema: 'DOCINV', database: 'docinv' })
export class ROUTINE_LOG {
    @PrimaryGeneratedColumn()
    LOG_ID: number;

    @Column()
    ROUTINE_ID: number;

    @Column({ type: 'date' })
    WORK_DATE: Date;

    @Column()
    EMPNO: string;

    @Column({ nullable: true })
    EMP_NAME: string;

    @Column({ nullable: true })
    SEC_CODE: string;

    @Column({ default: 'DONE' })
    STATUS: RoutineLogStatus;

    @Column({ type: 'decimal', precision: 8, scale: 2, default: 0 })
    ACTUAL_HOURS: number;

    @Column({ nullable: true })
    REMARK: string;

    @Column({ default: 'SYSTEM' })
    CREATED_BY: string;

    @CreateDateColumn({ name: 'CREATED_AT', default: () => 'CURRENT_TIMESTAMP' })
    CREATED_AT: Date;

    @Column({ default: 'SYSTEM' })
    UPDATED_BY: string;

    @UpdateDateColumn({ name: 'UPDATED_AT', default: () => 'CURRENT_TIMESTAMP' })
    UPDATED_AT: Date;

    @ManyToOne(() => ROUTINE_TASK, (task) => task.logs, {
        onDelete: 'CASCADE',
    })
    @JoinColumn({ name: 'ROUTINE_ID', referencedColumnName: 'ROUTINE_ID' })
    task: ROUTINE_TASK;
}
