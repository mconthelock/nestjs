import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
@Entity({
    name: 'VOICE_CATEGORIES',
    schema: process.env.STATE == 'development' ? 'HRADMINTS' : 'HRADMIN',
    database: 'hradmin',
})
export class VOICE_CATEGORIES {
    @PrimaryGeneratedColumn()
    CATEGORY_ID: number;

    @Column()
    PARENT_ID: number;

    @Column()
    CATEGORY_CODE: string;

    @Column()
    NAME_TH: string;

    @Column()
    NAME_EN: string;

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
