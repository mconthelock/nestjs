import {
    Column,
    CreateDateColumn,
    Entity,
    OneToMany,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
} from 'typeorm';
import { PROGRAM_MODULE } from './PROGRAM_MODULE.entity';

@Entity({ name: 'PROGRAM_MST', schema: 'DOCINV', database: 'docinv' })
export class PROGRAM_MST {
    @PrimaryGeneratedColumn()
    PROGRAM_ID: number;

    @Column({ nullable: true })
    PROGRAM_CODE: string;

    @Column()
    PROGRAM_NAME: string;

    @Column()
    DIV_CODE: string;

    @Column({ default: '1' })
    DEV_TYPE: string;

    @Column({ nullable: true })
    DESCRIPTION: string;

    @Column({ default: '1' })
    STATUS: string;

    @Column({ default: 'SYSTEM' })
    CREATED_BY: string;

    @CreateDateColumn({ name: 'CREATED_AT', default: () => 'CURRENT_TIMESTAMP' })
    CREATED_AT: Date;

    @Column({ default: 'SYSTEM' })
    UPDATED_BY: string;

    @UpdateDateColumn({ name: 'UPDATED_AT', default: () => 'CURRENT_TIMESTAMP' })
    UPDATED_AT: Date;

    @OneToMany(() => PROGRAM_MODULE, (mod) => mod.program)
    modules: PROGRAM_MODULE[];
}
