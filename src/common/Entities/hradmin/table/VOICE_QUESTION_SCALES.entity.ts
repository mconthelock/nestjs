import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity({
    name: 'VOICE_QUESTION_SCALES',
    schema: process.env.STATE == 'development' ? 'HRADMINTS' : 'HRADMIN',
    database: 'hradmin',
})
export class VOICE_QUESTION_SCALES {
    @PrimaryGeneratedColumn()
    SCALE_ID: number;

    @Column()
    QUESTION_ID: number;

    @Column()
    SCORE_VALUE: number;

    @Column({ nullable: true })
    LABEL_TH: string;

    @Column({ nullable: true })
    LABEL_EN: string;

    @Column()
    IS_ENABLED: number;

    @Column()
    REQUIRE_REASON: number;
}
