import {
    Column,
    CreateDateColumn,
    Entity,
    JoinColumn,
    ManyToOne,
    OneToMany,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
} from 'typeorm';
import { SPECIAL_PROJECT, SpecialProjectStatus } from './SPECIAL_PROJECT.entity';
import { SPECIAL_PROJECT_LOG } from './SPECIAL_PROJECT_LOG.entity';
import { SPECIAL_PROJECT_TASK_ITEM } from './SPECIAL_PROJECT_TASK_ITEM.entity';

@Entity({ name: 'SPECIAL_PROJECT_TASK', schema: 'DOCINV', database: 'docinv' })
export class SPECIAL_PROJECT_TASK {
    @PrimaryGeneratedColumn()
    TASK_ID: number;

    @Column()
    PROJECT_ID: number;

    @Column({ default: 1 })
    TASK_SEQ: number;

    @Column()
    TASK_NAME: string;

    @Column({ nullable: true })
    TASK_DETAIL: string;

    @Column({ nullable: true })
    PIC_EMPNO: string;

    @Column({ nullable: true })
    PIC_NAME: string;

    @Column({ nullable: true })
    SEC_CODE: string;

    @Column({ type: 'date', nullable: true })
    PLAN_START_DATE: Date;

    @Column({ type: 'date', nullable: true })
    PLAN_END_DATE: Date;

    @Column({ type: 'date', nullable: true })
    ACTUAL_START_DATE: Date;

    @Column({ type: 'date', nullable: true })
    ACTUAL_END_DATE: Date;

    @Column({ type: 'decimal', precision: 10, scale: 2, default: 0 })
    PLAN_HOURS: number;

    @Column({ type: 'decimal', precision: 10, scale: 2, default: 0 })
    ACTUAL_HOURS: number;

    @Column({ type: 'decimal', precision: 5, scale: 2, default: 0 })
    PROGRESS_PCT: number;

    @Column({ default: 'NOT_STARTED' })
    STATUS: SpecialProjectStatus;

    @Column({ default: 'SYSTEM' })
    CREATED_BY: string;

    @CreateDateColumn({ name: 'CREATED_AT', default: () => 'CURRENT_TIMESTAMP' })
    CREATED_AT: Date;

    @Column({ default: 'SYSTEM' })
    UPDATED_BY: string;

    @UpdateDateColumn({ name: 'UPDATED_AT', default: () => 'CURRENT_TIMESTAMP' })
    UPDATED_AT: Date;

    @ManyToOne(() => SPECIAL_PROJECT, (project) => project.tasks, {
        onDelete: 'CASCADE',
    })
    @JoinColumn({ name: 'PROJECT_ID', referencedColumnName: 'PROJECT_ID' })
    project: SPECIAL_PROJECT;

    @OneToMany(() => SPECIAL_PROJECT_LOG, (log) => log.task)
    logs: SPECIAL_PROJECT_LOG[];

    @OneToMany(() => SPECIAL_PROJECT_TASK_ITEM, (item) => item.task)
    items: SPECIAL_PROJECT_TASK_ITEM[];
}
