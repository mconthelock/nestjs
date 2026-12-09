import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity({
    name: 'VOICE_ASSIGNMENT_ANSWERS',
    schema: process.env.STATE == 'development' ? 'HRADMINTS' : 'HRADMIN',
    database: 'hradmin',
})
export class VOICE_ASSIGNMENT_ANSWERS {
    @PrimaryGeneratedColumn()
    ANSWER_ID: number;

    @Column()
    ASSIGNMENT_ID: number;

    @Column()
    QUESTION_ID: number;

    @Column()
    IS_ANSWERED: number;

    @Column({ nullable: true })
    SCORE_VALUE_ENC: string;

    @Column({ nullable: true })
    REASON_TEXT_ENC: string;

    @Column()
    CREATED_AT: Date;

    @Column()
    UPDATED_AT: Date;
}
