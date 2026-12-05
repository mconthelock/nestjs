import { Entity, PrimaryColumn } from 'typeorm';

@Entity({
    name: 'VOICE_QUESTION_TYPES',
    schema: process.env.STATE == 'development' ? 'HRADMINTS' : 'HRADMIN',
    database: 'hradmin',
})
export class VOICE_QUESTION_TYPES {
    @PrimaryColumn()
    QUESTION_ID: number;

    @PrimaryColumn()
    EVALUATION_TYPE: string;
}
