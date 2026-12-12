import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { CONTRACT_RECORD } from './CONTRACT_RECORD.entity';

@Entity({ name: 'CONTRACT_ATTACHMENTS', schema: 'GPREPORT' })
export class CONTRACT_ATTACHMENTS {
    @PrimaryGeneratedColumn()
    FILE_ID: number;

    @Column()
    CONTRACT_ID: number;

    @Column()
    DOC_CATEGORY: string;

    @Column()
    ORIG_FILE_NAME: string;

    @Column()
    STORED_FILE_NAME: string;

    @Column()
    FILE_PATH: string;

    @Column()
    FILE_SIZE: number;

    @Column()
    MIME_TYPE: string;

    @Column()
    IS_ACTIVE: string;

    @Column()
    UPLOADED_BY: string;

    @Column()
    UPLOADED_AT: Date;

    @ManyToOne(() => CONTRACT_RECORD, (record) => record.attachments)
    @JoinColumn({ name: 'CONTRACT_ID', referencedColumnName: 'CONTRACT_ID' })
    record: CONTRACT_RECORD;
}
