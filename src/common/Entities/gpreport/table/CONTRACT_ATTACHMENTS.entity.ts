import { Column, Entity, PrimaryColumn } from 'typeorm';
@Entity({ name: 'CONTRACT_ATTACHMENTS', schema: 'GPREPORT' })
export class CONTRACT_ATTACHMENTS {
    @PrimaryColumn()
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
}
