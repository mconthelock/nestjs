import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity({
    name: 'VOICE_POSITION_CONFIGS',
    schema: process.env.STATE == 'development' ? 'HRADMINTS' : 'HRADMIN',
    database: 'hradmin',
})
export class VOICE_POSITION_CONFIGS {
    @PrimaryGeneratedColumn()
    POSITION_CONFIG_ID: number;

    @Column()
    POSITION_CODE: string;

    @Column()
    POSITION_NAME: string;

    @Column()
    HAS_SUBORDINATE: number;

    @Column()
    IS_ACTIVE: number;

    @Column({ nullable: true })
    CREATED_BY: string;

    @Column()
    CREATED_AT: Date;

    @Column({ nullable: true })
    UPDATED_BY: string;

    @Column()
    UPDATED_AT: Date;
}
