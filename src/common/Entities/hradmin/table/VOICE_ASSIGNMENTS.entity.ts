import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity({
    name: 'VOICE_ASSIGNMENTS',
    schema: process.env.STATE == 'development' ? 'HRADMINTS' : 'HRADMIN',
    database: 'hradmin',
})
export class VOICE_ASSIGNMENTS {
    @PrimaryGeneratedColumn()
    ASSIGNMENT_ID: number;

    @Column()
    PERIOD_ID: number;

    @Column()
    EVALUATEE_ID: number;

    @Column({ nullable: true })
    FORM_ID: number;

    @Column()
    EVALUATION_TYPE: string;

    @Column()
    EVALUATOR_TYPE: string;

    @Column()
    EVALUATOR_EMPNO_HASH: string;

    @Column()
    EVALUATOR_EMPNO_ENC: string;

    @Column()
    TARGET_EMPNO_HASH: string;

    @Column()
    TARGET_EMPNO_ENC: string;

    @Column({ nullable: true })
    ANONYMOUS_CODE: string;

    @Column()
    EVALUATION_CHANNEL: string;

    @Column()
    ALLOW_ADMIN_EDITING: number;

    @Column()
    STATUS: string;

    @Column()
    SUBMITTED_VIA: string;

    @Column({ nullable: true })
    ENTERED_BY_ADMIN_EMPNO: string;

    @Column({ nullable: true })
    ADMIN_NOTE: string;

    @Column({ nullable: true })
    OVERALL_STRENGTH_ENC: string;

    @Column({ nullable: true })
    OVERALL_IMPROVEMENT_ENC: string;

    @Column({ nullable: true })
    DECLINE_REASON_ENC: string;

    @Column({ nullable: true })
    DECLINED_AT: Date;

    @Column({ nullable: true })
    SUBMITTED_AT: Date;

    @Column({ nullable: true })
    CREATED_BY: string;

    @Column()
    CREATED_AT: Date;

    @Column({ nullable: true })
    UPDATED_BY: string;

    @Column()
    UPDATED_AT: Date;
}
