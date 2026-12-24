import {
    Column,
    CreateDateColumn,
    Entity,
    JoinColumn,
    ManyToOne,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
} from 'typeorm';
import { PROGRAM_MODULE } from './PROGRAM_MODULE.entity';

export type ProgramRevStatus =
    | 'DRAFT'
    | 'IN_REVIEW'
    | 'EFFECTIVE'
    | 'SUPERSEDED'
    | 'REJECTED'
    | 'CANCELLED';

@Entity({ name: 'PROGRAM_MODULE_REV', schema: 'DOCINV', database: 'docinv' })
export class PROGRAM_MODULE_REV {
    @PrimaryGeneratedColumn()
    REV_ID: number;

    @Column()
    MODULE_ID: number;

    @Column()
    REV_SEQ: number;

    @Column()
    REV_NO: string;

    @Column({ nullable: true })
    PREV_REV_ID: number;

    @Column({ default: 'DRAFT' })
    REV_STATUS: ProgramRevStatus;

    @Column({ nullable: true })
    REV_MESSAGE: string;

    @Column({ nullable: true })
    EFFECTIVE_DATE: Date;

    @Column({ nullable: true })
    SPEC_NFRMNO: number;

    @Column({ nullable: true })
    SPEC_VORGNO: string;

    @Column({ nullable: true })
    SPEC_CYEAR: string;

    @Column({ nullable: true })
    SPEC_CYEAR2: string;

    @Column({ nullable: true })
    SPEC_NRUNNO: number;

    @Column({ default: 'SYSTEM' })
    CREATED_BY: string;

    @CreateDateColumn({ name: 'CREATED_AT', default: () => 'CURRENT_TIMESTAMP' })
    CREATED_AT: Date;

    @Column({ default: 'SYSTEM' })
    UPDATED_BY: string;

    @UpdateDateColumn({ name: 'UPDATED_AT', default: () => 'CURRENT_TIMESTAMP' })
    UPDATED_AT: Date;

    @ManyToOne(() => PROGRAM_MODULE, (mod) => mod.revisions)
    @JoinColumn({ name: 'MODULE_ID', referencedColumnName: 'MODULE_ID' })
    module: PROGRAM_MODULE;
}
