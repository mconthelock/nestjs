import {
    Column,
    CreateDateColumn,
    Entity,
    JoinColumn,
    ManyToOne,
    PrimaryGeneratedColumn,
} from 'typeorm';
import { SPECIAL_PROJECT } from './SPECIAL_PROJECT.entity';

export type SpecialProjectPicRole = 'LEAD' | 'MEMBER';

@Entity({ name: 'SPECIAL_PROJECT_PIC', schema: 'DOCINV', database: 'docinv' })
export class SPECIAL_PROJECT_PIC {
    @PrimaryGeneratedColumn()
    PIC_ID: number;

    @Column()
    PROJECT_ID: number;

    @Column()
    EMPNO: string;

    @Column({ nullable: true })
    EMP_NAME: string;

    @Column({ nullable: true })
    SEC_CODE: string;

    @Column({ default: 'MEMBER' })
    ROLE: SpecialProjectPicRole;

    @Column({ default: 'SYSTEM' })
    CREATED_BY: string;

    @CreateDateColumn({ name: 'CREATED_AT', default: () => 'CURRENT_TIMESTAMP' })
    CREATED_AT: Date;

    @ManyToOne(() => SPECIAL_PROJECT, (project) => project.pics, {
        onDelete: 'CASCADE',
    })
    @JoinColumn({ name: 'PROJECT_ID', referencedColumnName: 'PROJECT_ID' })
    project: SPECIAL_PROJECT;
}
