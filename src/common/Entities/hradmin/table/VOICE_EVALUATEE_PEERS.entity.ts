import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity({
    name: 'VOICE_EVALUATEE_PEERS',
    schema: process.env.STATE == 'development' ? 'HRADMINTS' : 'HRADMIN',
    database: 'hradmin',
})
export class VOICE_EVALUATEE_PEERS {
    @PrimaryGeneratedColumn()
    EVALUATEE_PEER_ID: number;

    @Column()
    EVALUATEE_ID: number;

    @Column()
    PEER_EMPNO_HASH: string;

    @Column()
    PEER_EMPNO_ENC: string;

    @Column()
    EVALUATION_CHANNEL: string;

    @Column({ nullable: true })
    ANONYMOUS_CODE: string;

    @Column({ nullable: true })
    CREATED_BY: string;

    @Column()
    CREATED_AT: Date;

    @Column({ nullable: true })
    UPDATED_BY: string;

    @Column()
    UPDATED_AT: Date;
}
