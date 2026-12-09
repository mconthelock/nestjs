import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity({
    name: 'VOICE_FORM_ITEMS',
    schema: process.env.STATE == 'development' ? 'HRADMINTS' : 'HRADMIN',
    database: 'hradmin',
})
export class VOICE_FORM_ITEMS {
    @PrimaryGeneratedColumn()
    FORM_ITEM_ID: number;

    @Column()
    FORM_ID: number;

    @Column()
    QUESTION_ID: number;

    @Column()
    SORT_ORDER: number;

    @Column()
    IS_REQUIRED: number;
}
