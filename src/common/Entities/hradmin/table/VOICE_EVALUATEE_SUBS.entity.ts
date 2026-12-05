import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity({
    name: 'VOICE_EVALUATEE_SUBS',
    schema: process.env.STATE == 'development' ? 'HRADMINTS' : 'HRADMIN',
    database: 'hradmin',
})
export class VOICE_EVALUATEE_SUBS {
    @PrimaryGeneratedColumn()
    EVALUATEE_SUB_ID: number;

    @Column()
    EVALUATEE_ID: number;

    @Column()
    SUB_EMPNO_HASH: string;

    @Column()
    SUB_EMPNO_ENC: string;

    @Column()
    EVALUATION_CHANNEL: string;

    @Column({ nullable: true })
    ANONYMOUS_CODE: string;

    @Column()
    SAMPLED_AT: Date;

    @Column({ nullable: true })
    CREATED_BY: string;

    @Column()
    CREATED_AT: Date;

    @Column({ nullable: true })
    UPDATED_BY: string;

    @Column()
    UPDATED_AT: Date;
}
