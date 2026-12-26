import {
    Column,
    CreateDateColumn,
    Entity,
    JoinColumn,
    ManyToOne,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
} from 'typeorm';
import { SPECIAL_PROJECT } from './SPECIAL_PROJECT.entity';
import { SPECIAL_PROJECT_TASK } from './SPECIAL_PROJECT_TASK.entity';
import { SPECIAL_PROJECT_TASK_ITEM } from './SPECIAL_PROJECT_TASK_ITEM.entity';

@Entity({ name: 'SPECIAL_PROJECT_LOG', schema: 'DOCINV', database: 'docinv' })
export class SPECIAL_PROJECT_LOG {
    @PrimaryGeneratedColumn()
    LOG_ID: number;

    @Column()
    PROJECT_ID: number;

    @Column({ nullable: true })
    TASK_ID: number;

    @Column({ nullable: true })
    ITEM_ID: number;

    @Column()
    EMPNO: string;

    @Column({ nullable: true })
    EMP_NAME: string;

    @Column({ nullable: true })
    SEC_CODE: string;

    @Column({ type: 'date' })
    WORK_DATE: Date;

    @Column({ type: 'decimal', precision: 8, scale: 2 })
    HOURS_SPENT: number;

    @Column({ type: 'decimal', precision: 5, scale: 2, nullable: true })
    PROGRESS_PCT: number;

    @Column()
    WORK_DETAIL: string;

    @Column({ default: 'SYSTEM' })
    CREATED_BY: string;

    @CreateDateColumn({ name: 'CREATED_AT', default: () => 'CURRENT_TIMESTAMP' })
    CREATED_AT: Date;

    @Column({ default: 'SYSTEM' })
    UPDATED_BY: string;

    @UpdateDateColumn({ name: 'UPDATED_AT', default: () => 'CURRENT_TIMESTAMP' })
    UPDATED_AT: Date;

    @ManyToOne(() => SPECIAL_PROJECT, (project) => project.logs, {
        onDelete: 'CASCADE',
    })
    @JoinColumn({ name: 'PROJECT_ID', referencedColumnName: 'PROJECT_ID' })
    project: SPECIAL_PROJECT;

    @ManyToOne(() => SPECIAL_PROJECT_TASK, (task) => task.logs, {
        onDelete: 'SET NULL',
        nullable: true,
    })
    @JoinColumn({ name: 'TASK_ID', referencedColumnName: 'TASK_ID' })
    task: SPECIAL_PROJECT_TASK;

    @ManyToOne(() => SPECIAL_PROJECT_TASK_ITEM, {
        onDelete: 'SET NULL',
        nullable: true,
    })
    @JoinColumn({ name: 'ITEM_ID', referencedColumnName: 'ITEM_ID' })
    item: SPECIAL_PROJECT_TASK_ITEM;
}
