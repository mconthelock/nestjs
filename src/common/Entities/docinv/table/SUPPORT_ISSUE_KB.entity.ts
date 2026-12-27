import {
    Column,
    CreateDateColumn,
    Entity,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
} from 'typeorm';

@Entity({ name: 'SUPPORT_ISSUE_KB', schema: 'DOCINV', database: 'docinv' })
export class SUPPORT_ISSUE_KB {
    @PrimaryGeneratedColumn()
    ISSUE_ID: number;

    @Column()
    TITLE: string;

    @Column({ default: 'SOFTWARE' })
    CATEGORY: string;

    @Column({ nullable: true })
    TAGS: string;

    @Column({ nullable: true })
    SYSTEM_NAME: string;

    @Column({ type: 'decimal', precision: 8, scale: 2, default: 0.25 })
    DEFAULT_HOURS: number;

    @Column({ nullable: true })
    ROOT_CAUSE: string;

    @Column({ nullable: true })
    ACTION_TAKEN: string;

    @Column({ type: 'decimal', default: 0 })
    USE_COUNT: number;

    @Column({ type: 'decimal', default: 1 })
    IS_ACTIVE: number;

    @Column({ default: 'SYSTEM' })
    CREATED_BY: string;

    @CreateDateColumn({ name: 'CREATED_AT', default: () => 'CURRENT_TIMESTAMP' })
    CREATED_AT: Date;

    @Column({ default: 'SYSTEM' })
    UPDATED_BY: string;

    @UpdateDateColumn({ name: 'UPDATED_AT', default: () => 'CURRENT_TIMESTAMP' })
    UPDATED_AT: Date;
}
