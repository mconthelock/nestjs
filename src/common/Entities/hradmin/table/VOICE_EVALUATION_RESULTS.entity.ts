import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity({
    name: 'VOICE_EVALUATION_RESULTS',
    schema: process.env.STATE == 'development' ? 'HRADMINTS' : 'HRADMIN',
    database: 'hradmin',
})
export class VOICE_EVALUATION_RESULTS {
    @PrimaryGeneratedColumn()
    RESULT_ID: number;

    @Column()
    PERIOD_ID: number;

    @Column()
    EVALUATEE_ID: number;

    @Column()
    EMPNO_HASH: string;

    @Column()
    EMPNO_ENC: string;

    @Column({ nullable: true })
    PERFORMANCE_SCORE_ENC: string;

    @Column({ nullable: true })
    POTENTIAL_PERCENT_ENC: string;

    @Column({ nullable: true })
    NINE_BOX_GROUP: number;

    @Column({ nullable: true })
    SELF_AVG_SCORE_ENC: string;

    @Column({ nullable: true })
    MANAGER_AVG_SCORE_ENC: string;

    @Column({ nullable: true })
    PEER_AVG_SCORE_ENC: string;

    @Column({ nullable: true })
    SUB_AVG_SCORE_ENC: string;

    @Column({ nullable: true })
    OVERALL_AVG_SCORE_ENC: string;

    @Column()
    EVALUATION_STATUS: string;

    @Column({ nullable: true })
    CALCULATED_AT: Date;

    @Column({ nullable: true })
    CREATED_BY: string;

    @Column()
    CREATED_AT: Date;

    @Column({ nullable: true })
    UPDATED_BY: string;

    @Column()
    UPDATED_AT: Date;
}
