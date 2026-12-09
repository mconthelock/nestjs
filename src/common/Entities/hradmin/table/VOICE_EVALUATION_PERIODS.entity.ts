import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity({
    name: 'VOICE_EVALUATION_PERIODS',
    schema: process.env.STATE == 'development' ? 'HRADMINTS' : 'HRADMIN',
    database: 'hradmin',
})
export class VOICE_EVALUATION_PERIODS {
    @PrimaryGeneratedColumn()
    PERIOD_ID: number;

    @Column()
    PERIOD_CODE: string;

    @Column()
    PERIOD_NAME: string;

    @Column()
    EVALUATION_TYPE: string;

    @Column()
    EVAL_YEAR: number;

    @Column({ nullable: true })
    DESCRIPTION: string;

    @Column({ nullable: true })
    NOMINATION_START_DATE: Date;

    @Column({ nullable: true })
    NOMINATION_END_DATE: Date;

    @Column()
    START_DATE: Date;

    @Column()
    END_DATE: Date;

    @Column({ nullable: true })
    RESULT_ANNOUNCE_DATE: Date;

    @Column()
    REMIND_BEFORE_DAYS: number;

    @Column()
    ALLOW_DRAFT: number;

    @Column()
    ALLOW_EDIT_BEFORE_CLOSE: number;

    @Column()
    AUTO_NOTIFY: number;

    @Column()
    MIN_ANON_RESPONDENTS: number;

    @Column()
    STATUS: string;

    @Column({ nullable: true })
    CREATED_BY: string;

    @Column()
    CREATED_AT: Date;

    @Column({ nullable: true })
    UPDATED_BY: string;

    @Column()
    UPDATED_AT: Date;
}
