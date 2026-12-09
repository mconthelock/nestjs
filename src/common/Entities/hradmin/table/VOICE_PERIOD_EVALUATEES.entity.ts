import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity({
    name: 'VOICE_PERIOD_EVALUATEES',
    schema: process.env.STATE == 'development' ? 'HRADMINTS' : 'HRADMIN',
    database: 'hradmin',
})
export class VOICE_PERIOD_EVALUATEES {
    @PrimaryGeneratedColumn()
    EVALUATEE_ID: number;

    @Column()
    PERIOD_ID: number;

    @Column()
    EMPNO_HASH: string;

    @Column()
    EMPNO_ENC: string;

    @Column({ nullable: true })
    POSITION_CONFIG_ID: number;

    @Column({ nullable: true })
    SNAPSHOT_EMP_NAME_ENC: string;

    @Column({ nullable: true })
    SNAPSHOT_POS_CODE: string;

    @Column({ nullable: true })
    SNAPSHOT_POS_NAME: string;

    @Column({ nullable: true })
    SNAPSHOT_DIV_CODE: string;

    @Column({ nullable: true })
    SNAPSHOT_DIV_NAME: string;

    @Column({ nullable: true })
    SNAPSHOT_DEPT_CODE: string;

    @Column({ nullable: true })
    SNAPSHOT_DEPT_NAME: string;

    @Column({ nullable: true })
    SNAPSHOT_SEC_CODE: string;

    @Column({ nullable: true })
    SNAPSHOT_SEC_NAME: string;

    @Column()
    IS_INCLUDED: number;

    @Column()
    SELF_CHANNEL: string;

    @Column()
    SELF_ENABLED: number;

    @Column({ nullable: true })
    MANAGER_EMPNO_HASH: string;

    @Column({ nullable: true })
    MANAGER_EMPNO_ENC: string;

    @Column()
    MANAGER_CHANNEL: string;

    @Column()
    SUBORDINATE_ENABLED: number;

    @Column()
    SUBORDINATE_CHANNEL: string;

    @Column()
    SUBORDINATE_PERCENT: number;

    @Column()
    SUBORDINATE_MIN_COUNT: number;

    @Column({ nullable: true })
    SUBORDINATE_TOTAL_KNOWN: number;

    @Column({ nullable: true })
    CREATED_BY: string;

    @Column()
    CREATED_AT: Date;

    @Column({ nullable: true })
    UPDATED_BY: string;

    @Column()
    UPDATED_AT: Date;
}
