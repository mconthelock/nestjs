import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
@Entity({ name: 'CONTRACT_AUDIT_LOG', schema: 'GPREPORT' })
export class CONTRACT_AUDIT_LOG {
    @PrimaryGeneratedColumn()
    LOG_ID: number;

    @Column()
    CONTRACT_ID: number;

    @Column()
    FORM_REF_NO: string;

    @Column()
    MODULE_NAME: string;

    @Column()
    ACTION_TYPE: string;

    @Column()
    OLD_VALUE: string;

    @Column()
    NEW_VALUE: string;

    @Column()
    REMARK: string;

    @Column()
    ACTION_BY: string;

    @Column()
    ACTION_AT: Date;
}
