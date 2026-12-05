import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity({
    name: 'VOICE_AUDIT_LOGS',
    schema: process.env.STATE == 'development' ? 'HRADMINTS' : 'HRADMIN',
    database: 'hradmin',
})
export class VOICE_AUDIT_LOGS {
    @PrimaryGeneratedColumn()
    AUDIT_ID: number;

    @Column()
    ACTOR_EMPNO: string;

    @Column()
    ACTOR_ROLE: string;

    @Column()
    ACTION_TYPE: string;

    @Column()
    TARGET_TABLE: string;

    @Column({ nullable: true })
    TARGET_RECORD_ID: number;

    @Column({ nullable: true })
    PERIOD_ID: number;

    @Column({ nullable: true })
    TARGET_EMPNO_HASH: string;

    @Column({ nullable: true })
    IP_ADDRESS: string;

    @Column({ nullable: true })
    USER_AGENT: string;

    @Column({ nullable: true })
    DETAIL_NOTE: string;

    @Column()
    CREATED_AT: Date;
}
