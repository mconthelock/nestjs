import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity({
    name: 'VOICE_RESULT_FACTORS',
    schema: process.env.STATE == 'development' ? 'HRADMINTS' : 'HRADMIN',
    database: 'hradmin',
})
export class VOICE_RESULT_FACTORS {
    @PrimaryGeneratedColumn()
    RESULT_FACTOR_ID: number;

    @Column()
    RESULT_ID: number;

    @Column()
    CATEGORY_ID: number;

    @Column({ nullable: true })
    OVERALL_SCORE_ENC: string;

    @Column({ nullable: true })
    POTENTIAL_PCT_ENC: string;

    @Column({ nullable: true })
    SELF_SCORE_ENC: string;

    @Column({ nullable: true })
    MANAGER_SCORE_ENC: string;

    @Column({ nullable: true })
    PEER_SCORE_ENC: string;

    @Column({ nullable: true })
    SUB_SCORE_ENC: string;

    @Column()
    CREATED_AT: Date;

    @Column()
    UPDATED_AT: Date;
}
