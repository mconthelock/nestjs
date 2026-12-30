import { Column, Entity, PrimaryColumn } from 'typeorm';

export type DataScope = 'OWN' | 'DEPT' | 'DIV' | 'ALL';

@Entity({ name: 'APP_PERMISSIONS_GROUP', schema: 'DOCINV', database: 'docinv' })
export class APP_PERMISSIONS_GROUP {
    @PrimaryColumn()
    PROGRAM: number;

    @PrimaryColumn()
    GROUP_ID: number;

    @PrimaryColumn()
    PERM_KEY: string;

    @Column()
    DATA_SCOPE: DataScope;

    @Column()
    UPDATED_BY: string | null;

    @Column()
    UPDATED_AT: Date;
}
