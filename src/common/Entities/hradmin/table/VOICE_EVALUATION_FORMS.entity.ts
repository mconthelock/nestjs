import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity({
    name: 'VOICE_EVALUATION_FORMS',
    schema: process.env.STATE == 'development' ? 'HRADMINTS' : 'HRADMIN',
    database: 'hradmin',
})
export class VOICE_EVALUATION_FORMS {
    @PrimaryGeneratedColumn()
    FORM_ID: number;

    @Column()
    EVALUATION_TYPE: string;

    @Column()
    POSITION_CONFIG_ID: number;

    @Column()
    EVALUATOR_TYPE: string;

    @Column()
    STATUS: string;

    @Column()
    ALLOW_ADMIN_EDITING: number;

    @Column({ nullable: true })
    CREATED_BY: string;

    @Column()
    CREATED_AT: Date;

    @Column({ nullable: true })
    UPDATED_BY: string;

    @Column()
    UPDATED_AT: Date;
}
