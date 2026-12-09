import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
@Entity({
    name: 'VOICE_QUESTIONS',
    schema: process.env.STATE == 'development' ? 'HRADMINTS' : 'HRADMIN',
    database: 'hradmin',
})
export class VOICE_QUESTIONS {
    @PrimaryGeneratedColumn()
    QUESTION_ID: number;

    @Column()
    CATEGORY_ID: number;

    @Column()
    QUESTION_TEXT_TH: string;

    @Column()
    QUESTION_TEXT_EN: string;

    @Column()
    DESCRIPTION_TH: string;

    @Column()
    DESCRIPTION_EN: string;

    @Column()
    SORT_ORDER: number;

    @Column()
    IS_ACTIVE: number;

    @Column()
    CREATED_BY: string;

    @Column()
    CREATED_AT: Date;

    @Column()
    UPDATED_BY: string;

    @Column()
    UPDATED_AT: Date;
}
