import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity({ name: 'UNIFORM_GROUP', schema: 'GPREPORT' })
export class UNIFORM_GROUP {
    @PrimaryColumn()
    GROUP_ID: string;

    @Column({ nullable: true })
    GROUP_NAME: string | null;

    @Column({ nullable: true })
    GROUP_NAME_EN: string | null;

    @Column({ nullable: true })
    GROUP_OWNER: string | null;

    @Column({ type: 'number', nullable: true })
    GROUP_SEQ: number | null;

    @Column({ nullable: true })
    GROUP_STATUS: string | null;

    @Column({ nullable: true })
    GROUP_REMARK: string | null;

    @Column({ nullable: true })
    UPDATE_BY: string | null;

    @Column({ type: 'date', nullable: true })
    UPDATE_DATE: Date | null;
}
