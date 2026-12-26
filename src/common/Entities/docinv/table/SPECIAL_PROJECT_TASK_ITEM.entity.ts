import {
    Column,
    CreateDateColumn,
    Entity,
    JoinColumn,
    ManyToOne,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
} from 'typeorm';
import { SPECIAL_PROJECT_TASK } from './SPECIAL_PROJECT_TASK.entity';

export type SpecialProjectTaskItemStatus =
    | 'PENDING'
    | 'IN_PROGRESS'
    | 'DONE'
    | 'CANCELED';

@Entity({
    name: 'SPECIAL_PROJECT_TASK_ITEM',
    schema: 'DOCINV',
    database: 'docinv',
})
export class SPECIAL_PROJECT_TASK_ITEM {
    @PrimaryGeneratedColumn()
    ITEM_ID: number;

    @Column()
    TASK_ID: number;

    @Column()
    PROJECT_ID: number;

    @Column({ default: 1 })
    ITEM_SEQ: number;

    @Column()
    ITEM_NAME: string;

    @Column({ nullable: true })
    TARGET_REF: string;

    @Column({ type: 'date', nullable: true })
    PLAN_DATE: Date;

    @Column({ type: 'decimal', precision: 8, scale: 2, default: 0 })
    PLAN_HOURS: number;

    @Column({ type: 'decimal', precision: 5, scale: 2, default: 0 })
    PROGRESS_PCT: number;

    @Column({ default: 'PENDING' })
    STATUS: SpecialProjectTaskItemStatus;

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

    @ManyToOne(() => SPECIAL_PROJECT_TASK, (task) => task.items, {
        onDelete: 'CASCADE',
    })
    @JoinColumn({ name: 'TASK_ID', referencedColumnName: 'TASK_ID' })
    task: SPECIAL_PROJECT_TASK;
}
