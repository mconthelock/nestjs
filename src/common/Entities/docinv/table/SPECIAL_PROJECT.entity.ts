import {
    Column,
    CreateDateColumn,
    Entity,
    OneToMany,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
} from 'typeorm';
import { SPECIAL_PROJECT_TASK } from './SPECIAL_PROJECT_TASK.entity';
import { SPECIAL_PROJECT_LOG } from './SPECIAL_PROJECT_LOG.entity';
import { SPECIAL_PROJECT_PIC } from './SPECIAL_PROJECT_PIC.entity';

export type SpecialProjectStatus = 'NOT_STARTED' | 'ONGOING' | 'COMPLETED' | 'HOLD' | 'CANCELED';

export type SpecialProjectPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

@Entity({ name: 'SPECIAL_PROJECT', schema: 'DOCINV', database: 'docinv' })
export class SPECIAL_PROJECT {
    @PrimaryGeneratedColumn()
    PROJECT_ID: number;

    @Column()
    PROJECT_CODE: string;

    @Column()
    FISCAL_YEAR: number;

    @Column()
    PROJECT_NAME: string;

    @Column({ nullable: true })
    DESCRIPTION: string;

    @Column({ default: 'INFRA' })
    CATEGORY: string;

    @Column({ default: 'MEDIUM' })
    PRIORITY: SpecialProjectPriority;

    @Column({ nullable: true })
    SEC_CODE: string;

    @Column({ nullable: true })
    OWNER_EMPNO: string;

    @Column({ nullable: true })
    OWNER_NAME: string;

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

    @OneToMany(() => SPECIAL_PROJECT_TASK, (task) => task.project)
    tasks: SPECIAL_PROJECT_TASK[];

    @OneToMany(() => SPECIAL_PROJECT_LOG, (log) => log.project)
    logs: SPECIAL_PROJECT_LOG[];

    @OneToMany(() => SPECIAL_PROJECT_PIC, (pic) => pic.project)
    pics: SPECIAL_PROJECT_PIC[];
}
