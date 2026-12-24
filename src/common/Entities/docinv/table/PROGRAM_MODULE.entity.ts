import {
    Column,
    CreateDateColumn,
    Entity,
    JoinColumn,
    ManyToOne,
    OneToMany,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
} from 'typeorm';
import { PROGRAM_MST } from './PROGRAM_MST.entity';
import { PROGRAM_MODULE_REV } from './PROGRAM_MODULE_REV.entity';

@Entity({ name: 'PROGRAM_MODULE', schema: 'DOCINV', database: 'docinv' })
export class PROGRAM_MODULE {
    @PrimaryGeneratedColumn()
    MODULE_ID: number;

    @Column()
    PROGRAM_ID: number;

    @Column({ nullable: true })
    MODULE_CODE: string;

    @Column()
    MODULE_NAME: string;

    @Column({ nullable: true })
    CURRENT_REV_ID: number;

    @Column({ nullable: true })
    CURRENT_REV_NO: string;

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

    @ManyToOne(() => PROGRAM_MST, (program) => program.modules)
    @JoinColumn({ name: 'PROGRAM_ID', referencedColumnName: 'PROGRAM_ID' })
    program: PROGRAM_MST;

    @OneToMany(() => PROGRAM_MODULE_REV, (rev) => rev.module)
    revisions: PROGRAM_MODULE_REV[];
}
